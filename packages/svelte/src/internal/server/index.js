/** @import { ComponentType, SvelteComponent, Component } from 'svelte' */
/** @import { Csp, RenderOutput } from '../../server/public.js' */
/** @import { Store } from '#shared' */
export { FILENAME, HMR } from '../../constants.js';
import { attr, clsx, to_class, to_style } from '../shared/attributes.js';
import { is_promise, noop } from '../shared/utils.js';
import { subscribe_to_store } from '../../store/utils.js';
import {
	UNINITIALIZED,
	ELEMENT_PRESERVE_ATTRIBUTE_CASE,
	ELEMENT_IS_NAMESPACED,
	ELEMENT_IS_INPUT
} from '../../constants.js';
import { escape_html } from '../../escaping.js';
import { DEV } from 'esm-env';
import { EMPTY_COMMENT, BLOCK_OPEN, BLOCK_OPEN_ELSE } from './hydration.js';
import { validate_store } from '../shared/validate.js';
import {
	is_boolean_attribute,
	is_raw_text_element,
	is_void,
	REGEX_VALID_TAG_NAME
} from '../../utils.js';
import { Renderer } from './renderer.js';
import * as e from './errors.js';
import { ssr_context, with_ssr_context } from './context.js';

// https://html.spec.whatwg.org/multipage/syntax.html#attributes-2
// https://infra.spec.whatwg.org/#noncharacter
const INVALID_ATTR_NAME_CHAR_REGEX =
	/[\s'">/=\u{FDD0}-\u{FDEF}\u{FFFE}\u{FFFF}\u{1FFFE}\u{1FFFF}\u{2FFFE}\u{2FFFF}\u{3FFFE}\u{3FFFF}\u{4FFFE}\u{4FFFF}\u{5FFFE}\u{5FFFF}\u{6FFFE}\u{6FFFF}\u{7FFFE}\u{7FFFF}\u{8FFFE}\u{8FFFF}\u{9FFFE}\u{9FFFF}\u{AFFFE}\u{AFFFF}\u{BFFFE}\u{BFFFF}\u{CFFFE}\u{CFFFF}\u{DFFFE}\u{DFFFF}\u{EFFFE}\u{EFFFF}\u{FFFFE}\u{FFFFF}\u{10FFFE}\u{10FFFF}]/u;

/**
 * @param {Renderer} renderer
 * @param {string} tag
 * @param {(tag: string) => Record<string, unknown> | void} attributes_fn
 * @param {() => void} [children_fn]
 * @returns {void}
 */
export function element(renderer, tag, attributes_fn = noop, children_fn) {
	renderer.push('<!---->');

	if (tag) {
		if (!REGEX_VALID_TAG_NAME.test(tag)) {
			e.dynamic_element_invalid_tag({ tag });
		}
		renderer.push(`<${tag}`);
		const attrs = attributes_fn(tag);
		renderer.push(`>`);

		if (!is_void(tag)) {
			const content = tag === 'textarea' && attrs ? textarea_value(attrs) : null;
			if (content != null) {
				renderer.push(content);
			} else {
				children_fn?.();
			}
			if (!is_raw_text_element(tag)) {
				renderer.push(EMPTY_COMMENT);
			}
			renderer.push(`</${tag}>`);
		}
	}

	renderer.push('<!---->');
}

/**
 * Only available on the server and when compiling with the `server` option.
 * Takes a component and returns an object with `body` and `head` properties on it, which you can use to populate the HTML when server-rendering your app.
 * @template {Record<string, any>} Props
 * @param {Component<Props> | ComponentType<SvelteComponent<Props>>} component
 * @param {{ props?: Omit<Props, '$$slots' | '$$events'>; context?: Map<any, any>; idPrefix?: string; csp?: Csp; transformError?: (error: unknown) => unknown }} [options]
 * @returns {RenderOutput}
 */
export function render(component, options = {}) {
	if (options.csp?.hash && options.csp.nonce) {
		e.invalid_csp();
	}
	return Renderer.render(/** @type {Component<Props>} */ (component), options);
}

/**
 * @param {string} hash
 * @param {Renderer} renderer
 * @param {(renderer: Renderer) => Promise<void> | void} fn
 * @returns {void}
 */
export function head(hash, renderer, fn) {
	renderer.head((renderer) => {
		renderer.push(`<!--${hash}-->`);
		renderer.child(fn);
		renderer.push(EMPTY_COMMENT);
	});
}

/**
 * @param {Renderer} renderer
 * @param {boolean} is_html
 * @param {Record<string, string>} props
 * @param {() => void} component
 * @param {boolean} dynamic
 * @returns {void}
 */
export function css_props(renderer, is_html, props, component, dynamic = false) {
	const styles = style_object_to_string(props);

	if (is_html) {
		renderer.push(`<svelte-css-wrapper style="display: contents; ${styles}">`);
	} else {
		renderer.push(`<g style="${styles}">`);
	}

	component();

	if (!dynamic) {
		renderer.push('<!---->');
	}

	if (is_html) {
		renderer.push('</svelte-css-wrapper>');
	} else {
		renderer.push('</g>');
	}
}

/**
 * @param {Record<string, unknown>} attrs
 * @param {string} [css_hash]
 * @param {Record<string, boolean>} [classes]
 * @param {Record<string, string> | [Record<string, string>, Record<string, string>]} [styles]
 * @param {number} [flags]
 * @param {string} [tag]
 * @param {unknown} [bound_value]
 * @param {unknown} [bound_checked]
 * @returns {string}
 */
export function attributes(
	attrs,
	css_hash,
	classes,
	styles,
	flags = 0,
	tag,
	bound_value,
	bound_checked
) {
	if (styles) {
		attrs.style = to_style(attrs.style, styles);
	}

	if (attrs.class) {
		attrs.class = clsx(attrs.class);
	}

	// As with set_class, omit the attribute if merging removed the last class.
	if (css_hash || classes || attrs.class === '') {
		attrs.class = to_class(attrs.class, css_hash, classes);
	}

	let attr_str = '';
	let name;

	const is_html = (flags & ELEMENT_IS_NAMESPACED) === 0;
	const lowercase = (flags & ELEMENT_PRESERVE_ATTRIBUTE_CASE) === 0;
	const is_input = (flags & ELEMENT_IS_INPUT) !== 0 || (is_html && tag === 'input');
	const names = Object.keys(attrs);
	const value_key =
		is_input && bound_value == null ? input_attribute_key(attrs, names, 'value') : undefined;
	const checked_key =
		is_input && bound_checked == null ? input_attribute_key(attrs, names, 'checked') : undefined;

	for (let i = 0; i < names.length; i++) {
		name = names[i];
		// omit functions, internal svelte properties and invalid attribute names
		if (typeof attrs[name] === 'function') continue;
		if (name[0] === '$' && name[1] === '$') continue; // faster than name.startsWith('$$')
		if (name === '' || INVALID_ATTR_NAME_CHAR_REGEX.test(name)) continue;

		var value = attrs[name];
		var lower = name.toLowerCase();

		if (lowercase) name = lower;

		// omit event handler attributes
		if (lower.length > 2 && lower.startsWith('on')) continue;

		if (tag === 'textarea' && is_value_property(names[i], value)) continue;

		if (name === 'defaultvalue' || name === 'defaultchecked') {
			if (is_input) {
				name = name === 'defaultvalue' ? 'value' : 'checked';
			} else if (tag) {
				// Other elements don't have corresponding HTML attributes.
				continue;
			}
		}

		if (is_input && (name === 'value' || name === 'checked')) {
			if (names[i] !== (name === 'value' ? value_key : checked_key)) continue;
		}

		attr_str += attr(name, value, is_html && is_boolean_attribute(name));
	}

	// Bindings are applied after all spread attributes on the client. An unset
	// binding reads the control instead of overwriting its initial value.
	if (bound_value != null) attr_str += attr('value', bound_value);
	if (bound_checked != null) attr_str += attr('checked', bound_checked, true);
	return attr_str;
}

/**
 * Only emit one attribute. The client applies differently cased keys in object
 * order, but a non-nullish property wins over an attribute or default.
 * @param {Record<string, unknown>} attrs
 * @param {string[]} names
 * @param {'value' | 'checked'} name
 */
function input_attribute_key(attrs, names, name) {
	let property;
	let fallback;

	for (const key of names) {
		const lower = key.toLowerCase();
		if (lower === name && attrs[key] != null) {
			if (key === 'value' || typeof attrs[key] !== 'string') {
				property = key;
			} else {
				fallback = key;
			}
		} else if (lower === 'default' + name) {
			fallback = key;
		}
	}

	return property ?? fallback;
}

/**
 * String values with other casings (e.g. `VALUE`) are set as attributes,
 * not properties, by the client spread handler.
 * @param {string} name
 * @param {unknown} value
 */
function is_value_property(name, value) {
	return name === 'value' || (typeof value !== 'string' && name.toLowerCase() === 'value');
}

/**
 * Get the initial text for a textarea from its merged props.
 * @param {Record<string, unknown>} attrs
 * @param {unknown} [bound_value] takes precedence over a `value` from the spread, regardless of order
 * @returns {string | null}
 */
export function textarea_value(attrs, bound_value) {
	let value;
	let default_value;

	for (const name of Object.keys(attrs)) {
		if (is_value_property(name, attrs[name])) {
			value = attrs[name];
		} else if (name.toLowerCase() === 'defaultvalue') {
			default_value = attrs[name];
		}
	}

	return textarea_content(bound_value ?? value, default_value);
}

/**
 * @param {unknown} value
 * @param {unknown} [default_value]
 */
export function textarea_content(value, default_value) {
	value ??= default_value;
	if (value == null || typeof value === 'function') return null;

	const content = escape_html(value);
	// HTML parsing discards the first newline immediately after the opening tag.
	return /^[\n\r]/.test(content) ? '\n' + content : content;
}

/**
 * @param {Record<string, unknown>[]} props
 * @returns {Record<string, unknown>}
 */
export function spread_props(props) {
	/** @type {Record<string, unknown>} */
	const merged_props = {};
	let key;

	for (let i = 0; i < props.length; i++) {
		const obj = props[i];
		if (obj == null) continue;
		for (key of Object.keys(obj)) {
			const desc = Object.getOwnPropertyDescriptor(obj, key);
			if (desc) {
				// Later props must be able to override this property.
				desc.configurable = true;
				Object.defineProperty(merged_props, key, desc);
			} else {
				merged_props[key] = obj[key];
			}
		}
	}
	return merged_props;
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function stringify(value) {
	return typeof value === 'string' ? value : value == null ? '' : value + '';
}

/** @param {Record<string, string>} style_object */
function style_object_to_string(style_object) {
	return Object.keys(style_object)
		.filter(/** @param {any} key */ (key) => style_object[key] != null && style_object[key] !== '')
		.map(/** @param {any} key */ (key) => `${key}: ${escape_html(style_object[key], true)};`)
		.join(' ');
}

/**
 * @param {any} value
 * @param {string | undefined} [hash]
 * @param {Record<string, boolean>} [directives]
 */
export function attr_class(value, hash, directives) {
	var result = to_class(value, hash, directives);
	return result ? ` class="${escape_html(result, true)}"` : '';
}

/**
 * @param {any} value
 * @param {Record<string,any>|[Record<string,any>,Record<string,any>]} [directives]
 */
export function attr_style(value, directives) {
	var result = to_style(value, directives);
	return result ? ` style="${escape_html(result, true)}"` : '';
}

/**
 * @template V
 * @param {Record<string, [any, any, any]>} store_values
 * @param {string} store_name
 * @param {Store<V> | null | undefined} store
 * @returns {V}
 */
export function store_get(store_values, store_name, store) {
	if (DEV) {
		validate_store(store, store_name.slice(1));
	}

	// it could be that someone eagerly updates the store in the instance script, so
	// we should only reuse the store value in the template
	if (store_name in store_values && store_values[store_name][0] === store) {
		return store_values[store_name][2];
	}

	store_values[store_name]?.[1](); // if store was switched, unsubscribe from old store
	store_values[store_name] = [store, null, undefined];
	const unsub = subscribe_to_store(
		store,
		/** @param {any} v */ (v) => (store_values[store_name][2] = v)
	);
	store_values[store_name][1] = unsub;
	return store_values[store_name][2];
}

/**
 * Sets the new value of a store and returns that value.
 * @template V
 * @param {Store<V>} store
 * @param {V} value
 * @returns {V}
 */
export function store_set(store, value) {
	store.set(value);
	return value;
}

/**
 * Updates a store with a new value.
 * @template V
 * @param {Record<string, [any, any, any]>} store_values
 * @param {string} store_name
 * @param {Store<V>} store
 * @param {any} expression
 */
export function store_mutate(store_values, store_name, store, expression) {
	store_set(store, store_get(store_values, store_name, store));
	return expression;
}

/**
 * @param {Record<string, [any, any, any]>} store_values
 * @param {string} store_name
 * @param {Store<number>} store
 * @param {1 | -1} [d]
 * @returns {number}
 */
export function update_store(store_values, store_name, store, d = 1) {
	let store_value = store_get(store_values, store_name, store);
	store.set(store_value + d);
	return store_value;
}

/**
 * @param {Record<string, [any, any, any]>} store_values
 * @param {string} store_name
 * @param {Store<number>} store
 * @param {1 | -1} [d]
 * @returns {number}
 */
export function update_store_pre(store_values, store_name, store, d = 1) {
	const value = store_get(store_values, store_name, store) + d;
	store.set(value);
	return value;
}

/** @param {Record<string, [any, any, any]>} store_values */
export function unsubscribe_stores(store_values) {
	for (const store_name of Object.keys(store_values)) {
		store_values[store_name][1]();
	}
}

/**
 * @param {Renderer} renderer
 * @param {Record<string, any>} $$props
 * @param {string} name
 * @param {Record<string, unknown>} slot_props
 * @param {null | (() => void)} fallback_fn
 * @returns {void}
 */
export function slot(renderer, $$props, name, slot_props, fallback_fn) {
	var slot_fn = $$props.$$slots?.[name];
	// Interop: Can use snippets to fill slots
	if (slot_fn === true) {
		slot_fn = $$props[name === 'default' ? 'children' : name];
	}

	if (slot_fn !== undefined) {
		slot_fn(renderer, slot_props);
	} else {
		fallback_fn?.();
	}
}

/**
 * @param {Record<string, unknown>} props
 * @param {string[]} rest
 * @returns {Record<string, unknown>}
 */
export function rest_props(props, rest) {
	/** @type {Record<string, unknown>} */
	const rest_props = {};
	let key;
	for (key of Object.keys(props)) {
		if (!rest.includes(key)) {
			rest_props[key] = props[key];
		}
	}
	return rest_props;
}

/**
 * @param {Record<string, unknown>} props
 * @returns {Record<string, unknown>}
 */
export function sanitize_props(props) {
	const { children, $$slots, ...sanitized } = props;
	return sanitized;
}

/**
 * @param {Record<string, any>} props
 * @returns {Record<string, boolean>}
 */
export function sanitize_slots(props) {
	/** @type {Record<string, boolean>} */
	const sanitized = {};
	if (props.children) sanitized.default = true;
	for (const key of Object.keys(props.$$slots || {})) {
		sanitized[key] = true;
	}
	return sanitized;
}

/**
 * Legacy mode: If the prop has a fallback and is bound in the
 * parent component, propagate the fallback value upwards.
 * @param {Record<string, unknown>} props_parent
 * @param {Record<string, unknown>} props_now
 */
export function bind_props(props_parent, props_now) {
	for (const key of Object.keys(props_now)) {
		const initial_value = props_parent[key];
		const value = props_now[key];
		if (
			initial_value === undefined &&
			value !== undefined &&
			Object.getOwnPropertyDescriptor(props_parent, key)?.set
		) {
			props_parent[key] = value;
		}
	}
}

/**
 * @template V
 * @param {Renderer} renderer
 * @param {Promise<V>} promise
 * @param {null | (() => void)} pending_fn
 * @param {(value: V) => void} then_fn
 * @returns {void}
 */
function await_block(renderer, promise, pending_fn, then_fn) {
	if (is_promise(promise)) {
		renderer.push(BLOCK_OPEN);
		promise.then(null, noop);
		if (pending_fn !== null) {
			pending_fn();
		}
	} else if (then_fn !== null) {
		renderer.push(BLOCK_OPEN_ELSE);
		then_fn(promise);
	}
}

export { await_block as await };

/** @param {any} array_like_or_iterator */
export function ensure_array_like(array_like_or_iterator) {
	if (array_like_or_iterator) {
		return array_like_or_iterator.length !== undefined
			? array_like_or_iterator
			: Array.from(array_like_or_iterator);
	}
	return [];
}

/**
 * @template V
 * @param {() => V} get_value
 */
export function once(get_value) {
	let value = /** @type {V} */ (UNINITIALIZED);
	return () => {
		if (value === UNINITIALIZED) {
			value = get_value();
		}
		return value;
	};
}

/**
 * Create an unique ID
 * @param {Renderer} renderer
 * @returns {string}
 */
export function props_id(renderer) {
	const uid = renderer.global.uid();
	renderer.push('<!--$' + uid + '-->');
	return uid;
}

export { attr, clsx };

export { html } from './blocks/html.js';

export { for_await } from '../shared/context.js';
export { save, save_context, unsave } from './context.js';

export { push_element, pop_element, validate_snippet_args } from './dev.js';

export { snapshot } from '../shared/clone.js';

export { fallback, to_array, exclude_from_object, to_property_key } from '../shared/utils.js';

export {
	invalid_default_snippet,
	validate_dynamic_element_tag,
	validate_void_dynamic_element,
	prevent_snippet_stringification,
	validate_snippet
} from '../shared/validate.js';

export { escape_html as escape };

/**
 * @template T
 * @param {()=>T} fn
 * @returns {(new_value?: T) => (T | void)}
 */
export function derived(fn) {
	// deriveds created during render are memoized,
	// deriveds created outside (e.g. SvelteKit `page` stuff) are not
	return writable_derived(ssr_context === null ? fn : once(fn));
}

/**
 * @template T
 * @param {() => T} get_value
 * @returns {(new_value?: T) => (T | undefined)}
 */
function writable_derived(get_value) {
	let updated_value = /** @type {T | undefined} */ (UNINITIALIZED);

	return function (new_value) {
		if (arguments.length > 0) {
			updated_value = new_value;
		}

		return updated_value === UNINITIALIZED ? get_value() : updated_value;
	};
}

/**
 * @template {number | bigint} T
 * @param {(value?: T) => T} derived
 * @param {1 | -1} [d]
 * @returns {T}
 */
export function update_derived(derived, d = 1) {
	const value = derived();
	let increase = typeof value === 'bigint' ? BigInt(d) : d;
	// for some reason TS is mad even if T is always number or bigint
	derived(value + /** @type {*} */ (increase));
	return value;
}

/**
 * @template {number | bigint} T
 * @param {(value?: T) => T} derived
 * @param {1 | -1} [d]
 * @returns {T}
 */
export function update_derived_pre(derived, d = 1) {
	const old_value = derived();
	let increase = typeof old_value === 'bigint' ? BigInt(d) : d;
	// for some reason TS is mad even if T is always number or bigint
	const value = old_value + /** @type {*} */ (increase);
	derived(value);
	return value;
}

/**
 * @template T
 * @param {()=>T} fn
 */
export function async_derived(fn) {
	return Promise.resolve(with_ssr_context(ssr_context, fn)).then((value) => {
		return writable_derived(() => value);
	});
}
