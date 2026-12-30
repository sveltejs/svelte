/** @import { Source } from '#client' */
import { DEV } from 'esm-env';
import {
	get,
	active_effect,
	update_version,
	active_reaction,
	current_sources,
	set_update_version,
	set_active_reaction,
	is_destroying_effect,
	teardown_version
} from './runtime.js';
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
	source as create_source,
	state as source,
	check_mutation,
	unchecked_set,
	unchecked_increment,
	defer_eager_effects,
	flush_deferred_eager_effects
} from './reactivity/sources.js';
import { effect_tracking } from './reactivity/effects.js';
import { COMPONENT_SYMBOL, PROXY_PATH_SYMBOL, STATE_SYMBOL } from '#client/constants';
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

/** @type {WeakMap<Source, Source<number>>} */
const membership = new WeakMap();

/** @param {Source} s */
function presence_version(s) {
	var version = membership.get(s);
	if (version === undefined) {
		version = create_source(0);
		if (DEV && s.label) tag(version, s.label);
		membership.set(s, version);
	}
	return version;
}

/** @param {Source} s */
function invalidate_presence(s) {
	// A reader can first subscribe after a fork changes the key but before it commits.
	if (batch_values !== null || membership.has(s)) {
		unchecked_increment(presence_version(s));
	}
}

/**
 * A teardown can repeat an insertion or deletion already made by the batch.
 * The property's write clears the derived cache. In views where membership
 * changed, its version must also stop reverting to the one before the flush.
 * @param {Source} s
 */
function teardown_presence(s) {
	var version = membership.get(s);
	if (version === undefined) return;

	var present = batch_value(s) !== UNINITIALIZED;
	for (var context = teardown_context; context !== null; context = context.parent) {
		var previous = context.reverted_values.get(s);
		if (previous !== undefined && (previous.v !== UNINITIALIZED) !== present) {
			context.reverted_values.delete(version);
		}
	}
}

/** @param {Source} s */
function is_present(s) {
	if (current_sources?.has(s) || (!effect_tracking() && !membership.has(s))) {
		return get(s) !== UNINITIALIZED;
	}

	// Track insertions and deletions. Read the value from the current batch or teardown.
	get(presence_version(s));
	return observed_value(s) !== UNINITIALIZED;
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
 * @returns {T}
 */
export function proxy(value) {
	// if non-proxyable, a component instance, or already a proxy, return `value`
	if (
		typeof value !== 'object' ||
		value === null ||
		STATE_SYMBOL in value ||
		COMPONENT_SYMBOL in value
	) {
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

	return new Proxy(target, {
		defineProperty(_, prop, descriptor) {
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
			if (s === undefined) {
				with_parent(() => {
					var s = source(descriptor.value, stack);
					sources.set(prop, s);
					if (DEV && typeof prop === 'string') {
						tag(s, get_label(path, prop));
					}
					return s;
				});
			} else {
				var added = batch_value(s) === UNINITIALIZED;
				if (is_destroying_effect && !added) teardown_presence(s);
				unchecked_set(s, proxy(descriptor.value));
				if (added && !is_proxied_array) invalidate_presence(s);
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
				if (is_destroying_effect) {
					teardown_presence(s);
					teardown_write(s, version);
				}
				return true;
			}

			unchecked_set(s, UNINITIALIZED);
			if (!is_proxied_array) invalidate_presence(s);
			unchecked_increment(version);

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
				if (v !== UNINITIALIZED) return v;

				// A deleted own property may reveal an inherited one
				return Reflect.get(
					DEV && is_proxied_array ? inspectable_prototype : prototype,
					prop,
					receiver
				);
			}

			return Reflect.get(target, prop, receiver);
		},

		getOwnPropertyDescriptor(target, prop) {
			var descriptor = Reflect.getOwnPropertyDescriptor(target, prop);
			var s = sources.get(prop);

			// Descriptors also expose the value. Track it directly, including inherited keys
			// that could later be shadowed by an own property.
			if (
				s === undefined &&
				(active_effect !== null || active_reaction !== null) &&
				(descriptor === undefined || descriptor.writable)
			) {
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

				// Array methods like map and filter check each index just before reading its value.
				var present = is_proxied_array ? get(s) !== UNINITIALIZED : is_present(s);
				return present || prop in prototype;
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
					unchecked_set(s, proxy(value));

					sources.set(prop, s);
				}
			} else {
				var p = with_parent(() => proxy(value));
				if (is_destroying_effect && has) teardown_presence(s);
				unchecked_set(s, p);
			}

			// Set the new value before updating any signals so that any listeners get the new value
			if (descriptor?.set) {
				descriptor.set.call(receiver, value);
			}

			if (!has) {
				if (!is_proxied_array && s !== undefined) invalidate_presence(s);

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

			/**
			 * @this {any[]}
			 * @param {any[]} args
			 */
			return function (...args) {
				defer_eager_effects();
				try {
					return value.apply(this, args);
				} finally {
					flush_deferred_eager_effects();
				}
			};
		}
	});
}
