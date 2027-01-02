/** @import { Effect, Source } from '#client' */
import { DEV } from 'esm-env';
import {
	get,
	active_effect,
	update_version,
	active_reaction,
	set_update_version,
	set_active_reaction,
	is_destroying_effect,
	teardown_version
} from './runtime.js';
import { destroy_effect, eager_effect } from './reactivity/effects.js';
import {
	array_prototype,
	get_descriptor,
	get_prototype_of,
	has_own_property,
	is_array,
	is_extensible,
	object_prototype
} from '../shared/utils.js';
import {
	state as source,
	eager_effects,
	check_mutation,
	unchecked_set,
	unchecked_increment,
	defer_eager_effects,
	flush_deferred_eager_effects
} from './reactivity/sources.js';
import {
	COMPONENT_SYMBOL,
	DIRTY,
	PROXY_META_SYMBOL,
	PROXY_PATH_SYMBOL,
	STATE_SYMBOL
} from '#client/constants';
import { UNINITIALIZED } from '../../constants.js';
import * as e from './errors.js';
import { tag } from './dev/tracing.js';
import { get_error } from '../shared/dev.js';
import { tracing_mode_flag } from '../flags/index.js';
import {
	batch_value,
	batch_values,
	is_eager,
	teardown_context,
	teardown_write
} from './reactivity/batch.js';

// TODO move all regexes into shared module?
const regex_is_valid_identifier = /^[a-zA-Z_$][a-zA-Z_$0-9]*$/;

/**
 * @typedef {{
 *   self: any;
 *   sources: Map<any, Source<any>>;
 *   links: Array<{ pm: ProxyMeta, k: any }>;
 *   fires: Array<{ cb: () => void, n: Source<number>, e: Effect }>;
 *   observed: boolean;
 * }} ProxyMeta
 */

/**
 * Creates the dispatch half of an `onchange` root: a notifier source paired with an
 * eager effect, so callbacks run synchronously inside `set()` and inherit the existing
 * fork gating and deferral behaviour. The original callback is kept alongside so it
 * can be detached again by identity
 * @param {() => void} onchange
 * @returns {{ cb: () => void, n: Source<number>, e: Effect }}
 */
function create_fire(onchange) {
	var notifier = source(0);
	var initial = true;
	var running = false;

	var effect = eager_effect(() => {
		get(notifier);

		if (initial) {
			initial = false;
			return;
		}

		// guard against the callback synchronously mutating its own tree
		if (running) return;
		running = true;

		// the callback is user code, not part of the effect: it may write state
		// (which `set` forbids inside eager effects) and must not track its reads
		var previous_reaction = active_reaction;
		set_active_reaction(null);

		try {
			onchange();
		} finally {
			set_active_reaction(previous_reaction);
			running = false;
		}
	});

	return { cb: onchange, n: notifier, e: effect };
}

/**
 * Whether `link` still describes where `meta.self` sits in its parent: the parent's
 * source for that key holds this proxy, or a user wrapper that forwards to it
 * @param {{ pm: ProxyMeta, k: any }} link
 * @param {ProxyMeta} meta
 */
function is_live(link, meta) {
	var s = link.pm.sources.get(link.k);
	if (s === undefined) return false;

	var v = s.v;
	return (
		v === meta.self ||
		(v !== null &&
			typeof v === 'object' &&
			STATE_SYMBOL in v &&
			/** @type {any} */ (v)[PROXY_META_SYMBOL] === meta)
	);
}

/**
 * Registers `parent_meta[key]` as a (possibly stale) way to reach a root from `child`.
 * Links are never eagerly removed — they are verified and pruned during `collect_roots`
 * @param {any} child
 * @param {ProxyMeta} parent_meta
 * @param {any} key
 */
function link_child(child, parent_meta, key) {
	if (child === null || typeof child !== 'object' || !(STATE_SYMBOL in child)) return;

	var meta = /** @type {ProxyMeta | undefined} */ (child[PROXY_META_SYMBOL]);
	if (meta === undefined) return;

	var links = meta.links;

	var linked = false;

	// links to this parent under other keys survive only while those slots still hold
	// the child, so index churn (`unshift`, `sort`) cannot grow the list
	for (var i = links.length - 1; i >= 0; i -= 1) {
		var link = links[i];
		if (link.pm !== parent_meta) continue;

		if (link.k === key) {
			linked = true;
		} else if (!is_live(link, meta)) {
			links.splice(i, 1);
		}
	}

	if (linked) return;

	links.push({ pm: parent_meta, k: key });
	observe(meta);
}

/**
 * Marks a node observed and links its already-materialized children, so references
 * captured before the node joined an observed tree still reach a root
 * @param {ProxyMeta} meta
 */
function observe(meta) {
	if (meta.observed) return;
	meta.observed = true;

	for (var [key, s] of meta.sources) {
		if (s.v !== UNINITIALIZED) {
			link_child(s.v, meta, key);
		}
	}
}

/**
 * Walks rootward from `meta`, verifying each link against the parent's backing source.
 * Dead links are pruned in place; live chains contribute their roots to `fires`
 * @param {ProxyMeta} meta
 * @param {Set<ProxyMeta>} visited
 * @param {Set<ProxyMeta['fires'][number]>} fires
 */
function collect_roots(meta, visited, fires) {
	if (visited.has(meta)) return;
	visited.add(meta);

	for (var i = 0; i < meta.fires.length; i += 1) {
		fires.add(meta.fires[i]);
	}

	var links = meta.links;

	for (var j = links.length - 1; j >= 0; j -= 1) {
		if (is_live(links[j], meta)) {
			collect_roots(links[j].pm, visited, fires);
		} else {
			links.splice(j, 1);
		}
	}
}

/** @param {ProxyMeta} meta */
function notify_onchange(meta) {
	/** @type {Set<ProxyMeta>} */
	var visited = new Set();
	/** @type {Set<ProxyMeta['fires'][number]>} */
	var fires = new Set();
	collect_roots(meta, visited, fires);

	if (fires.size === 0) {
		// nothing reachable fires any more (roots detached, or every route pruned), so the
		// whole visited region leaves the observed state instead of walking on every write
		for (var m of visited) {
			m.links.length = 0;
			m.observed = false;
		}
		return;
	}

	for (var fire of fires) {
		// a queued dirty eager effect already runs once, and every extra write costs a dev stack trace
		if ((fire.e.f & DIRTY) === 0 || !eager_effects.has(fire.e)) unchecked_increment(fire.n);
	}
}

/**
 * Detaches a callback previously attached with `proxy(value, onchange)`, used by the
 * `$state` shell so a reassigned variable's old tree stops firing its callback
 * @param {any} value
 * @param {() => void} onchange
 */
export function remove_onchange(value, onchange) {
	if (value === null || typeof value !== 'object' || !(STATE_SYMBOL in value)) return;

	var meta = /** @type {ProxyMeta | undefined} */ (value[PROXY_META_SYMBOL]);
	if (meta === undefined) return;

	var fires = meta.fires;

	for (var i = 0; i < fires.length; i += 1) {
		if (fires[i].cb === onchange) {
			destroy_effect(fires[i].e);
			fires.splice(i, 1);
			break;
		}
	}

	if (fires.length === 0 && meta.links.length === 0) {
		meta.observed = false;
	}
}

/** @type {WeakMap<Function, Function>} */
var batched_methods = new WeakMap();

/**
 * Wraps an array mutating method so eager effects run once per method call rather than
 * once per internal `set` (e.g. `push` writes an element and `length`). Memoised per
 * method, so `arr.push === arr.push` holds and reads allocate nothing
 * @param {Function} fn
 */
function batch_eager_method(fn) {
	var wrapped = batched_methods.get(fn);

	if (wrapped === undefined) {
		wrapped = function (/** @type {any[]} */ ...args) {
			defer_eager_effects();

			try {
				// @ts-ignore
				return fn.apply(this, args);
			} finally {
				flush_deferred_eager_effects();
			}
		};

		batched_methods.set(fn, wrapped);
	}

	return wrapped;
}

/**
 * What `get(source)` returns, without tracking it: a teardown sees the value from before the flush
 * @template T
 * @param {Source<T>} source
 * @returns {T}
 */
function observed_value(source) {
	var entry =
		is_destroying_effect && !is_eager && source.wv <= teardown_version
			? teardown_context?.reverted_values.get(source)
			: undefined;

	return (entry ?? batch_values?.get(source) ?? source).v;
}

/**
 * @template T
 * @param {T} value
 * @param {() => void} [onchange] fires synchronously when anything in the proxied tree changes. Only plain objects and arrays are proxied, so writes inside class instances or reactive built-ins like `SvelteMap` do not notify
 * @returns {T}
 */
export function proxy(value, onchange) {
	// if non-proxyable or a component instance, return `value`
	if (typeof value !== 'object' || value === null || COMPONENT_SYMBOL in value) {
		return value;
	}

	if (STATE_SYMBOL in value) {
		if (onchange !== undefined) {
			// attach an additional root callback to an existing proxy
			var m = /** @type {ProxyMeta | undefined} */ (/** @type {any} */ (value)[PROXY_META_SYMBOL]);

			if (m !== undefined) {
				m.fires.push(create_fire(onchange));
				observe(m);
			}
		}
		return value;
	}

	const prototype = get_prototype_of(value);

	if (prototype !== object_prototype && prototype !== array_prototype) {
		return value;
	}

	/** @type {Map<any, Source<any>>} */
	var sources = new Map();
	var is_proxied_array = is_array(value);
	var version = source(0);

	/**
	 * Only allocated once this proxy participates in an observed tree —
	 * proxies outside onchange trees never pay for this beyond a null check
	 * @type {ProxyMeta | null}
	 */
	var meta = null;

	var stack = DEV && tracing_mode_flag ? get_error('created at') : null;
	var parent_version = update_version;

	/**
	 * Executes the proxy in the context of the reaction it was originally created in, if any
	 * @template T
	 * @param {() => T} fn
	 */
	var with_parent = (fn) => {
		if (update_version === parent_version) {
			return fn();
		}

		// child source is being created after the initial proxy —
		// prevent it from being associated with the current reaction
		var reaction = active_reaction;
		var version = update_version;

		set_active_reaction(null);
		set_update_version(parent_version);

		var result = fn();

		set_active_reaction(reaction);
		set_update_version(version);

		return result;
	};

	var target = /** @type {any} */ (value);
	if (is_proxied_array) {
		// We need to create the length source eagerly to ensure that
		// mutations to the array are properly synced with our proxy
		sources.set('length', source(/** @type {any[]} */ (value).length, stack));
		if (DEV) {
			target = inspectable_array(target);
		}
	}

	/** Used in dev for $inspect.trace() */
	var path = '';
	let updating = false;
	/** @param {string} new_path */
	function update_path(new_path) {
		if (updating) return;
		updating = true;
		path = new_path;

		tag(version, `${path} version`);

		// rename all child sources and child proxies
		for (const [prop, source] of sources) {
			tag(source, get_label(path, prop));
		}
		updating = false;
	}

	/**
	 * Preserve an untouched property's value before mutating it, even if it cannot be proxied.
	 * @param {string | symbol} prop
	 * @param {PropertyDescriptor | undefined} descriptor
	 */
	var initial_source = (prop, descriptor) =>
		with_parent(() => {
			var value = descriptor?.writable ? descriptor.value : UNINITIALIZED;
			var s = source(value, stack);

			try {
				s.v = proxy(value);
			} catch {
				// An opaque old value (e.g. a revoked Proxy) must not prevent replacing or deleting it.
			}

			if (DEV) {
				tag(s, get_label(path, prop));
			}

			return s;
		});

	var p = new Proxy(target, {
		defineProperty(target, prop, descriptor) {
			if (
				!('value' in descriptor) ||
				descriptor.configurable === false ||
				descriptor.enumerable === false ||
				descriptor.writable === false
			) {
				// we disallow non-basic descriptors, because unless they are applied to the
				// target object — which we avoid, so that state can be forked — we will run
				// afoul of the various invariants
				// https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy/Proxy/getOwnPropertyDescriptor#invariants
				e.state_descriptors_fixed();
			}

			check_mutation(version);

			var s = sources.get(prop);
			var existing = s === undefined ? get_descriptor(target, prop) : undefined;
			var has = s === undefined ? existing !== undefined : batch_value(s) !== UNINITIALIZED;

			if (s === undefined) {
				// start from the previous state, so that batches and forks can revert the change
				s = initial_source(prop, existing);
				sources.set(prop, s);
			}

			var next = proxy(descriptor.value);
			var changed = batch_value(s) !== next;
			unchecked_set(s, next);

			// adding (or restoring) a property changes the keys of the object
			if (!has) {
				unchecked_increment(version);
			}

			if (changed && meta !== null && meta.observed) {
				link_child(next, meta, prop);
				notify_onchange(meta);
			}

			return true;
		},

		deleteProperty(target, prop) {
			check_mutation(version);

			var s = sources.get(prop);

			if (s === undefined) {
				var descriptor = get_descriptor(target, prop);
				if (descriptor === undefined) return true;

				s = initial_source(prop, descriptor);
				sources.set(prop, s);
			} else if (batch_value(s) === UNINITIALIZED) {
				// The teardown may still see the key, even though the batch already deleted it
				if (is_destroying_effect) teardown_write(s, version);
				return true;
			}

			unchecked_set(s, UNINITIALIZED);
			unchecked_increment(version);

			if (meta !== null && meta.observed) notify_onchange(meta);

			return true;
		},

		get(target, prop, receiver) {
			if (prop === STATE_SYMBOL) {
				return value;
			}

			if (DEV && prop === PROXY_PATH_SYMBOL) {
				return update_path;
			}

			var s = sources.get(prop);

			// symbols are never own properties, so this check can live off the hot path
			if (s === undefined && prop === PROXY_META_SYMBOL) {
				return (meta ??= { self: p, sources, links: [], fires: [], observed: false });
			}

			if (s === undefined) {
				var exists = prop in target;
				var descriptor = exists ? get_descriptor(target, prop) : undefined;

				// Track inherited reads only in reactions, where a later assignment can shadow them
				if (!exists || descriptor?.writable || (!descriptor && active_reaction !== null)) {
					s = with_parent(() => {
						var p = descriptor ? proxy(target[prop]) : UNINITIALIZED;
						var s = source(p, stack);

						if (DEV) {
							tag(s, get_label(path, prop));
						}

						return s;
					});

					sources.set(prop, s);
				}
			}

			if (s !== undefined) {
				var v = get(s);
				if (v !== UNINITIALIZED) {
					if (meta !== null && meta.observed) link_child(v, meta, prop);
					return v;
				}

				// A deleted own property may reveal an inherited one
				var reflected = Reflect.get(
					DEV && is_proxied_array ? inspectable_prototype : prototype,
					prop,
					receiver
				);
			} else {
				reflected = Reflect.get(target, prop, receiver);
			}

			if (
				meta !== null &&
				meta.observed &&
				is_proxied_array &&
				typeof prop === 'string' &&
				typeof reflected === 'function' &&
				ARRAY_MUTATING_METHODS.has(prop)
			) {
				// batch array methods so e.g. `push` (element + length) fires roots once
				return batch_eager_method(reflected);
			}

			return reflected;
		},

		getOwnPropertyDescriptor(target, prop) {
			this.has?.(target, prop);

			var descriptor = Reflect.getOwnPropertyDescriptor(target, prop);
			var s = sources.get(prop);

			// `has` doesn't track inherited keys, but Object.hasOwn must react to shadowing
			if (s === undefined && descriptor === undefined && active_reaction !== null) {
				s = initial_source(prop, descriptor);
				sources.set(prop, s);
			}

			if (s !== undefined) {
				var value = get(s);

				if (value === UNINITIALIZED) {
					return undefined;
				}

				if (descriptor && 'value' in descriptor) {
					descriptor.value = value;
				} else {
					return {
						enumerable: true,
						configurable: true,
						value,
						writable: true
					};
				}
			}

			return descriptor;
		},

		has(target, prop) {
			if (prop === STATE_SYMBOL) {
				return true;
			}

			var s = sources.get(prop);
			var has = s === undefined && Reflect.has(target, prop);

			if (
				s !== undefined ||
				((active_effect !== null || active_reaction !== null) &&
					(!has || get_descriptor(target, prop)?.writable))
			) {
				if (s === undefined) {
					s = with_parent(() => {
						var p = has ? proxy(target[prop]) : UNINITIALIZED;
						var s = source(p, stack);

						if (DEV) {
							tag(s, get_label(path, prop));
						}

						return s;
					});

					sources.set(prop, s);
				}

				var value = get(s);
				if (meta !== null && meta.observed) link_child(value, meta, prop);
				return value !== UNINITIALIZED || prop in prototype;
			}

			return has;
		},

		set(target, prop, value, receiver) {
			check_mutation(version);

			var s = sources.get(prop);
			var descriptor = get_descriptor(target, prop);
			var has = s === undefined ? descriptor !== undefined : batch_value(s) !== UNINITIALIZED;

			if (!has && descriptor === undefined && prop in target) {
				// Only writable data properties can be shadowed by assignment
				var inherited = get_descriptor(prototype, prop) ?? get_descriptor(object_prototype, prop);
				if (!inherited?.writable || !is_extensible(target)) return true;
			}

			var changed = false;

			// variable.length = value -> clear all signals with index >= value
			if (is_proxied_array && prop === 'length') {
				for (var i = value; i < batch_value(/** @type {Source<number>} */ (s)); i += 1) {
					var other_s = sources.get(i + '');
					if (other_s === undefined && i in target) {
						// Keep the original value available to other batches and discarded forks.
						other_s = initial_source(i + '', get_descriptor(target, i));
						sources.set(i + '', other_s);
					}

					if (other_s !== undefined) {
						unchecked_set(other_s, UNINITIALIZED);
					}
				}
			}

			// If we haven't yet created a source for this property, we need to ensure
			// we do so otherwise if we read it later, then the write won't be tracked and
			// the heuristics of effects will be different vs if we had read the proxied
			// object property before writing to that property.
			if (s === undefined) {
				if (!has || descriptor?.writable) {
					s = initial_source(prop, descriptor);
					var np = proxy(value);
					changed = !has || descriptor?.value !== value;
					unchecked_set(s, np);

					sources.set(prop, s);
				}
			} else {
				np = with_parent(() => proxy(value));
				changed = batch_value(s) !== np;
				unchecked_set(s, np);
			}

			if (meta !== null && meta.observed) {
				link_child(np, meta, prop);
			}

			// Set the new value before updating any signals so that any listeners get the new value
			if (descriptor?.set) {
				descriptor.set.call(receiver, value);
			}

			if (!has) {
				// If we have mutated an array directly, we might need to
				// signal that length has also changed. Do it before updating metadata
				// to ensure that iterating over the array as a result of a metadata update
				// will not cause the length to be out of sync.
				if (is_proxied_array && typeof prop === 'string' && is_array_index(prop)) {
					var ls = /** @type {Source<number>} */ (sources.get('length'));
					var n = Number(prop);

					if (n >= batch_value(ls)) {
						unchecked_set(ls, n + 1);
					}
				}

				unchecked_increment(version);
				changed = true;
			}

			if (changed && meta !== null && meta.observed) {
				notify_onchange(/** @type {ProxyMeta} */ (meta));
			}

			return true;
		},

		ownKeys(target) {
			get(version);

			var own_keys = Reflect.ownKeys(target).filter((key) => {
				var source = sources.get(key);
				return source === undefined || observed_value(source) !== UNINITIALIZED;
			});

			for (var [key, source] of sources) {
				if (observed_value(source) !== UNINITIALIZED && !has_own_property.call(target, key)) {
					own_keys.push(key);
				}
			}

			return own_keys;
		},

		setPrototypeOf() {
			e.state_prototype_fixed();
		}
	});

	if (onchange !== undefined) {
		meta = { self: p, sources, links: [], fires: [create_fire(onchange)], observed: true };
	}

	return p;
}

/**
 * Whether `key` is an array index, i.e. a key that affects an array's `length` when assigned.
 * Per spec, that's a canonical numeric string (it round-trips through `String(ToUint32(key))`)
 * from `'0'` to `'4294967294'` — `2 ** 32 - 1` is excluded because it's the maximum length.
 * Keys like `''`, `'05'`, `'1e2'`, `'-0'` or `'4294967296'` all coerce to integers,
 * but plain arrays treat them as ordinary properties.
 * https://tc39.es/ecma262/#array-index
 * @param {string} key
 */
function is_array_index(key) {
	var index = +key >>> 0;
	return index !== 0xffffffff && String(index) === key;
}

/**
 * @param {string} path
 * @param {string | symbol} prop
 */
function get_label(path, prop) {
	if (typeof prop === 'symbol') return `${path}[Symbol(${prop.description ?? ''})]`;
	if (regex_is_valid_identifier.test(prop)) return `${path}.${prop}`;
	return /^\d+$/.test(prop) ? `${path}[${prop}]` : `${path}['${prop}']`;
}

/**
 * @param {any} value
 */
export function get_proxied_value(value) {
	try {
		if (value !== null && typeof value === 'object' && STATE_SYMBOL in value) {
			return value[STATE_SYMBOL];
		}
	} catch {
		// the above if check can throw an error if the value in question
		// is the contentWindow of an iframe on another domain, in which
		// case we want to just return the value (because it's definitely
		// not a proxied value) so we don't break any JavaScript interacting
		// with that iframe (such as various payment companies client side
		// JavaScript libraries interacting with their iframes on the same
		// domain)
	}

	return value;
}

/**
 * @param {any} a
 * @param {any} b
 */
export function is(a, b) {
	return Object.is(get_proxied_value(a), get_proxied_value(b));
}

// Keep $inspect batching when a source falls back to an inherited array method
const inspectable_prototype = DEV ? inspectable_array(array_prototype) : array_prototype;

const ARRAY_MUTATING_METHODS = new Set([
	'copyWithin',
	'fill',
	'pop',
	'push',
	'reverse',
	'shift',
	'sort',
	'splice',
	'unshift'
]);

/**
 * Wrap array mutating methods so $inspect is triggered only once and
 * to prevent logging an array in intermediate state (e.g. with an empty slot)
 * @param {any[]} array
 */
function inspectable_array(array) {
	return new Proxy(array, {
		get(target, prop, receiver) {
			var value = Reflect.get(target, prop, receiver);
			if (!ARRAY_MUTATING_METHODS.has(/** @type {string} */ (prop))) {
				return value;
			}

			return batch_eager_method(value);
		}
	});
}
