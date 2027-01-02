/** @import { Derived, Effect, Source } from './types.js' */
import { DEV } from 'esm-env';
import {
	PROPS_IS_BINDABLE,
	PROPS_IS_IMMUTABLE,
	PROPS_IS_LAZY_INITIAL,
	PROPS_IS_RUNES,
	PROPS_IS_UPDATED
} from '../../../constants.js';
import { get_descriptor, is_function } from '../../shared/utils.js';
import { set, source, update } from './sources.js';
import { derived, derived_safe_equal } from './deriveds.js';
import { active_effect, get, set_active_effect, untrack } from '../runtime.js';
import * as e from '../errors.js';
import { DESTROYED, LEGACY_PROPS, STATE_SYMBOL } from '#client/constants';
import { proxy } from '../proxy.js';
import { capture_store_binding } from './store.js';
import { legacy_mode_flag } from '../../flags/index.js';

/**
 * The proxy handler for rest props (i.e. `const { x, ...rest } = $props()`).
 * Is passed the full `$$props` object and excludes the named props.
 * @type {ProxyHandler<{ props: Record<string | symbol, unknown>, exclude: Set<string | symbol>, name?: string }>}}
 */
const rest_props_handler = {
	get(target, key) {
		if (target.exclude.has(key)) return;
		return target.props[key];
	},
	set(target, key) {
		if (DEV) {
			// TODO should this happen in prod too?
			e.props_rest_readonly({ property: `${target.name}.${String(key)}` });
		}

		return false;
	},
	getOwnPropertyDescriptor(target, key) {
		if (target.exclude.has(key)) return;
		if (key in target.props) {
			return {
				enumerable: true,
				configurable: true,
				value: target.props[key]
			};
		}
	},
	has(target, key) {
		if (target.exclude.has(key)) return false;
		return key in target.props;
	},
	ownKeys(target) {
		return Reflect.ownKeys(target.props).filter((key) => !target.exclude.has(key));
	}
};

/** @type {WeakMap<object, { kind: 'rest' | 'legacy_rest' | 'spread', target: any }>} */
const proxy_targets = new WeakMap();

/**
 * Distinct from the reactive runtime's `UNINITIALIZED` sentinel so a derived
 * returning a missing prop is still tracked properly across disconnects.
 */
const MISSING_PROP = Symbol();

/**
 * @typedef {{
 * 	props: Record<string | symbol, unknown>,
 * 	exclude: Array<string | symbol>,
 * 	special: Record<string | symbol, (v?: unknown) => unknown>,
 * 	version: Source<number>,
 * 	keys: Map<string | symbol, Source<number>> | null,
 * 	parent_effect: Effect
 * }} LegacyRestTarget
 */

/**
 * Tracks reads of a specific key on a legacy `$$restProps` / `$$props` target so
 * unrelated key writes don't invalidate forwarded props whose key was untouched.
 * @param {LegacyRestTarget} target
 * @param {string | symbol} key
 */
function track_legacy_rest_key(target, key) {
	var keys = (target.keys ??= new Map());
	var version = keys.get(key);
	if (version === undefined) {
		version = source(0);
		keys.set(key, version);
	}
	get(version);
}

/**
 * Notifies listeners tracking a specific key on a legacy `$$restProps` / `$$props` target.
 * @param {LegacyRestTarget} target
 * @param {string | symbol} key
 */
function update_legacy_rest_key(target, key) {
	var version = target.keys?.get(key);
	if (version !== undefined) {
		update(version);
	}
}

/**
 * Whether `key` resolves directly to a property on an explicit plain-object
 * entry in `props` that cannot be overridden by a later spread or internal proxy.
 * @param {unknown} obj
 * @param {string} key
 * @returns {boolean}
 */
function has_direct_prop(obj, key) {
	const entry = proxy_targets.get(/** @type {object} */ (obj));
	if (!entry) return true;

	const { kind, target } = entry;
	if (kind === 'spread') {
		let i = target.props.length;
		while (i--) {
			const p = target.props[i];
			if (is_function(p) || typeof p !== 'object' || p === null) {
				return false;
			}
			if (proxy_targets.has(p)) {
				if (has_direct_prop(p, key)) return true;
				return false;
			}
			if (STATE_SYMBOL in p || LEGACY_PROPS in p) {
				return false;
			}
			if (key in p) {
				return true;
			}
		}
	}

	return false;
}

/**
 * Reads `key` from `obj` in a single pass, returning `MISSING_PROP` when
 * absent without invoking separate `has` and `get` traps on internal proxies.
 * @param {unknown} obj
 * @param {string} key
 * @returns {unknown}
 */
function read_raw_prop(obj, key) {
	if (typeof obj !== 'object' || obj === null) {
		return MISSING_PROP;
	}

	const entry = proxy_targets.get(obj);
	if (entry) {
		const { kind, target } = entry;
		if (kind === 'rest') {
			if (target.exclude.has(key)) return MISSING_PROP;
			return read_raw_prop(target.props, key);
		}
		if (kind === 'legacy_rest') {
			if (target.exclude.includes(key)) return MISSING_PROP;
			track_legacy_rest_key(target, key);
			if (key in target.special) return target.special[key]();
			return read_raw_prop(target.props, key);
		}

		let i = target.props.length;
		while (i--) {
			let p = target.props[i];
			if (is_function(p)) p = p();
			if (typeof p === 'object' && p !== null) {
				const value = proxy_targets.has(p)
					? read_raw_prop(p, key)
					: key in p
						? p[key]
						: MISSING_PROP;
				if (value !== MISSING_PROP) return value;
			}
		}
		return MISSING_PROP;
	}

	return key in obj ? /** @type {Record<string, unknown>} */ (obj)[key] : MISSING_PROP;
}

/**
 * @param {Record<string, unknown>} props
 * @param {Set<string>} exclude
 * @param {string} [name]
 * @returns {Record<string, unknown>}
 */
/*#__NO_SIDE_EFFECTS__*/
export function rest_props(props, exclude, name) {
	const target = DEV ? { props, exclude, name } : { props, exclude };
	const p = new Proxy(target, rest_props_handler);
	proxy_targets.set(p, { kind: 'rest', target });
	return p;
}

/**
 * The proxy handler for legacy $$restProps and $$props
 * @type {ProxyHandler<LegacyRestTarget>}
 */
const legacy_rest_props_handler = {
	get(target, key) {
		if (target.exclude.includes(key)) return;
		get(target.version);
		return key in target.special ? target.special[key]() : target.props[key];
	},
	set(target, key, value) {
		if (!(key in target.special)) {
			var previous_effect = active_effect;

			try {
				set_active_effect(target.parent_effect);

				// Handle props that can temporarily get out of sync with the parent
				/** @type {Record<string, (v?: unknown) => unknown>} */
				target.special[key] = prop(
					{
						get [key]() {
							return target.props[key];
						}
					},
					/** @type {string} */ (key),
					PROPS_IS_UPDATED
				);
			} finally {
				set_active_effect(previous_effect);
			}
		}

		target.special[key](value);
		update_legacy_rest_key(target, key);
		update(target.version); // $$props is coarse-grained: when $$props.x is updated, usages of $$props.y etc are also rerun
		return true;
	},
	getOwnPropertyDescriptor(target, key) {
		if (target.exclude.includes(key)) return;
		if (key in target.props) {
			return {
				enumerable: true,
				configurable: true,
				value: target.props[key]
			};
		}
	},
	deleteProperty(target, key) {
		// Svelte 4 allowed for deletions on $$restProps
		if (target.exclude.includes(key)) return true;
		target.exclude.push(key);
		update_legacy_rest_key(target, key);
		update(target.version);
		return true;
	},
	has(target, key) {
		if (target.exclude.includes(key)) return false;
		get(target.version);
		return key in target.special || key in target.props;
	},
	ownKeys(target) {
		return Reflect.ownKeys(target.props).filter((key) => !target.exclude.includes(key));
	}
};

/**
 * @param {Record<string, unknown>} props
 * @param {string[]} exclude
 * @returns {Record<string, unknown>}
 */
export function legacy_rest_props(props, exclude) {
	/** @type {LegacyRestTarget} */
	const target = {
		props,
		exclude,
		special: {},
		version: source(0),
		keys: null,
		// TODO this is only necessary because we need to track component
		// destruction inside `prop`, because of `bind:this`, but it
		// seems likely that we can simplify `bind:this` instead
		parent_effect: /** @type {Effect} */ (active_effect)
	};
	const p = new Proxy(target, legacy_rest_props_handler);
	proxy_targets.set(p, { kind: 'legacy_rest', target });
	return p;
}

/**
 * The proxy handler for spread props. Handles the incoming array of props
 * that looks like `() => { dynamic: props }, { static: prop }, ..` and wraps
 * them so that the whole thing is passed to the component as the `$$props` argument.
 * @type {ProxyHandler<{ props: Array<Record<string | symbol, unknown> | (() => Record<string | symbol, unknown>)> }>}}
 */
const spread_props_handler = {
	get(target, key) {
		let i = target.props.length;
		while (i--) {
			let p = target.props[i];
			if (is_function(p)) p = p();
			if (typeof p === 'object' && p !== null && key in p) return p[key];
		}
	},
	set(target, key, value) {
		let i = target.props.length;
		while (i--) {
			let p = target.props[i];
			if (is_function(p)) p = p();
			const desc = get_descriptor(p, key);
			if (desc && desc.set) {
				desc.set(value);
				return true;
			}
		}
		return false;
	},
	getOwnPropertyDescriptor(target, key) {
		let i = target.props.length;
		while (i--) {
			let p = target.props[i];
			if (is_function(p)) p = p();
			if (typeof p === 'object' && p !== null && key in p) {
				const descriptor = get_descriptor(p, key);
				if (descriptor && !descriptor.configurable) {
					// Prevent a "Non-configurability Report Error": The target is an array, it does
					// not actually contain this property. If it is now described as non-configurable,
					// the proxy throws a validation error. Setting it to true avoids that.
					descriptor.configurable = true;
				}
				return descriptor;
			}
		}
	},
	has(target, key) {
		// To prevent a false positive `is_entry_props` in the `prop` function
		if (key === STATE_SYMBOL || key === LEGACY_PROPS) return false;

		let i = target.props.length;
		while (i--) {
			let p = target.props[i];
			if (is_function(p)) p = p();
			if (typeof p === 'object' && p !== null && key in p) return true;
		}

		return false;
	},
	ownKeys(target) {
		/** @type {Array<string | symbol>} */
		const keys = [];

		for (let p of target.props) {
			if (is_function(p)) p = p();
			if (!p) continue;

			for (const key in p) {
				if (!keys.includes(key)) keys.push(key);
			}

			for (const key of Object.getOwnPropertySymbols(p)) {
				if (!keys.includes(key)) keys.push(key);
			}
		}

		return keys;
	}
};

/**
 * @param {Array<Record<string, unknown> | (() => Record<string, unknown>)>} props
 * @returns {any}
 */
export function spread_props(...props) {
	const target = { props };
	const p = new Proxy(target, spread_props_handler);
	proxy_targets.set(p, { kind: 'spread', target });
	return p;
}

/**
 * This function is responsible for synchronizing a possibly bound prop with the inner component state.
 * It is used whenever the compiler sees that the component writes to the prop, or when it has a default prop_value.
 * @template V
 * @param {Record<string, unknown>} props
 * @param {string} key
 * @param {number} flags
 * @param {V | (() => V)} [fallback]
 * @returns {(() => V | ((arg: V) => V) | ((arg: V, mutation: boolean) => V))}
 */
export function prop(props, key, flags, fallback) {
	var runes = !legacy_mode_flag || (flags & PROPS_IS_RUNES) !== 0;
	var bindable = (flags & PROPS_IS_BINDABLE) !== 0;
	var lazy = (flags & PROPS_IS_LAZY_INITIAL) !== 0;

	var fallback_value = /** @type {V} */ (fallback);
	var fallback_dirty = true;
	var fallback_signal = /** @type {Derived<V> | undefined} */ (undefined);

	var get_fallback = () => {
		if (lazy && runes) {
			fallback_signal ??= derived(/** @type {() => V} */ (fallback));
			return get(fallback_signal);
		}

		if (fallback_dirty) {
			fallback_dirty = false;

			fallback_value = lazy
				? untrack(/** @type {() => V} */ (fallback))
				: /** @type {V} */ (fallback);
		}

		return fallback_value;
	};

	/** @type {((v: V) => void) | undefined} */
	let setter;

	if (bindable) {
		// Can be the case when someone does `mount(Component, props)` with `let props = $state({...})`
		// or `createClassComponent(Component, props)`
		var is_entry_props = STATE_SYMBOL in props || LEGACY_PROPS in props;

		setter =
			get_descriptor(props, key)?.set ??
			(is_entry_props && key in props ? (v) => (props[key] = v) : undefined);
	}

	/** @type {V} */
	var initial_value;
	var is_store_sub = false;

	if (bindable) {
		[initial_value, is_store_sub] = capture_store_binding(() => /** @type {V} */ (props[key]));
	} else {
		initial_value = /** @type {V} */ (props[key]);
	}

	if (initial_value === undefined && fallback !== undefined) {
		initial_value = get_fallback();

		if (setter) {
			if (runes) e.props_invalid_value({ key });
			setter(initial_value);
		}
	}

	/**
	 * @param {() => V} read
	 * @returns {() => V}
	 */
	var create_getter = (read) =>
		runes
			? () => {
					var value = read();
					if (value === undefined) return get_fallback();
					fallback_dirty = true;
					return value;
				}
			: () => {
					var value = read();

					if (value !== undefined) {
						// in legacy mode, we don't revert to the fallback value
						// if the prop goes from defined to undefined. The easiest
						// way to model this is to make the fallback undefined
						// as soon as the prop has a value
						fallback_value = /** @type {V} */ (undefined);
					}

					return value === undefined ? fallback_value : value;
				};

	// prop is never written to — we only need a getter
	if (runes && (flags & PROPS_IS_UPDATED) === 0) {
		return create_getter(() => /** @type {V} */ (props[key]));
	}

	// prop is written to, but the parent component had `bind:foo` which
	// means we can just call `$$props.foo = value` directly
	if (setter) {
		var getter = create_getter(() => /** @type {V} */ (props[key]));
		var legacy_parent = props.$$legacy;
		return /** @type {() => V} */ (
			function (/** @type {V} */ value, /** @type {boolean} */ mutation) {
				if (arguments.length > 0) {
					// We don't want to notify if the value was mutated and the parent is in runes mode.
					// In that case the state proxy (if it exists) should take care of the notification.
					// If the parent is not in runes mode, we need to notify on mutation, too, that the prop
					// has changed because the parent will not be able to detect the change otherwise.
					if (!runes || !mutation || legacy_parent || is_store_sub) {
						/** @type {Function} */ (setter)(mutation ? getter() : value);
					}

					return value;
				}

				return getter();
			}
		);
	}

	// Either prop is written to, but there's no binding, which means we
	// create a derived that we can write to locally.
	// Or we are in legacy mode where we always create a derived to replicate that
	// Svelte 4 did not trigger updates when a primitive value was updated to the same value.
	// Track key presence and raw incoming value in a separate derived so that unrelated
	// spread object changes don't clear local overrides when this prop remains absent/unchanged.
	var derive = (flags & PROPS_IS_IMMUTABLE) !== 0 ? derived : derived_safe_equal;
	var raw = has_direct_prop(props, key)
		? null
		: derive(() => /** @type {V} */ (read_raw_prop(props, key)));
	var d = derive(
		create_getter(() => {
			if (raw === null) return /** @type {V} */ (props[key]);
			var value = get(raw);
			return value === MISSING_PROP ? /** @type {V} */ (undefined) : value;
		})
	);

	if (DEV) {
		d.label = key;
	}

	// Capture the initial value if it's bindable
	if (bindable) get(d);

	var parent_effect = /** @type {Effect} */ (active_effect);

	return /** @type {() => V} */ (
		function (/** @type {any} */ value, /** @type {boolean} */ mutation) {
			if (arguments.length > 0) {
				const new_value = mutation ? get(d) : runes && bindable ? proxy(value) : value;

				set(d, new_value);

				if ((raw === null || !runes) && fallback_value !== undefined) {
					fallback_value = new_value;
				}

				return value;
			}

			// Avoid recalculating the derived if the component was already destroyed
			// (people could access props in a timeout).
			if ((parent_effect.f & DESTROYED) !== 0) {
				return d.v;
			}

			return get(d);
		}
	);
}
