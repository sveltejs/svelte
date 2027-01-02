/** @import { Effect } from '#client' */
/** @import { Blocker } from '../../reactivity/async.js' */
import { DEV } from 'esm-env';
import { hydrating, set_hydrating } from '../hydration.js';
import {
	get_descriptor,
	get_descriptors,
	get_prototype_of,
	noop,
	run_all
} from '../../../shared/utils.js';
import { create_event, delegate, delegated } from './events.js';
import { add_form_reset_listener, autofocus, get_form_elements } from './misc.js';
import * as w from '../../warnings.js';
import {
	ATTRIBUTES_CACHE,
	DOCUMENT_FRAGMENT_NODE,
	FORM_RESET_HANDLER,
	IS_XHTML,
	TEXT_NODE
} from '#client/constants';
import { queue_micro_task } from '../task.js';
import {
	is_capture_event,
	can_delegate_event,
	is_non_reflected_boolean_attribute,
	normalize_attribute
} from '../../../../utils.js';
import {
	active_effect,
	active_reaction,
	get,
	set_active_effect,
	set_active_reaction
} from '../../runtime.js';
import { attach } from './attachments.js';
import { clsx } from '../../../shared/attributes.js';
import { set_class } from './class.js';
import { set_style } from './style.js';
import { ATTACHMENT_KEY, NAMESPACE_HTML, UNINITIALIZED } from '../../../../constants.js';
import { branch, destroy_effect, effect, managed } from '../../reactivity/effects.js';
import {
	init_select,
	select_option,
	set_default_select_value,
	set_selected
} from './bindings/select.js';
import { without_reactive_context } from './bindings/shared.js';
import { flatten } from '../../reactivity/async.js';
import {
	create_text,
	has_attribute,
	get_attribute,
	remove_attribute,
	set_attribute as set_attribute_op,
	remove_event_listener,
	node_name,
	set_element_value,
	set_element_checked,
	set_element_default_value,
	set_element_default_checked
} from '../operations.js';
import { current_renderer } from '../../custom-renderer/state.js';

export const CLASS = Symbol('class');
export const STYLE = Symbol('style');

const IS_CUSTOM_ELEMENT = Symbol('is custom element');
const IS_HTML = Symbol('is html');

const LINK_TAG = IS_XHTML ? 'link' : 'LINK';
const INPUT_TAG = IS_XHTML ? 'input' : 'INPUT';
const OPTION_TAG = IS_XHTML ? 'option' : 'OPTION';
const SELECT_TAG = IS_XHTML ? 'select' : 'SELECT';

/** @param {HTMLInputElement} input */
function remove_input_value(input) {
	var value = input.value;
	var preserve_selection = /^(email|number|password|search|tel|text|url)$/.test(input.type);

	// Mark text fields dirty first so removing the attribute doesn't clear the selection.
	// Other inputs need the value restored afterwards, e.g. checkboxes reflect the
	// attribute directly and range inputs may need to snap to a new step base.
	// An incomplete number (e.g. '-') reads as '', which would erase it.
	if (preserve_selection && (value || !input.validity.badInput)) input.value = value;
	// Don't invalidate the cached `value` expression.
	remove_attribute(input, 'value');
	if (!preserve_selection) input.value = value;
}

/**
 * The value/checked attribute in the template actually corresponds to the defaultValue property, so we need
 * to remove it upon hydration to avoid a bug when someone resets the form value.
 * @param {HTMLInputElement} input
 * @param {boolean} [value_only] Only clear a nullish `defaultValue`, leaving `checked` alone
 * @returns {void}
 */
export function remove_input_defaults(input, value_only = false) {
	if (!hydrating) return;

	var already_removed = false;

	// During hydration, wait until bindings have compared the current value with
	// the server-rendered default, but always clean up before a form reset.
	var remove_defaults = () => {
		if (already_removed) return;
		already_removed = true;

		// A default may have been set since hydration.
		if (has_attribute(input, 'value') && get_attributes(input).defaultValue == null) {
			remove_input_value(input);
		}

		if (!value_only && has_attribute(input, 'checked')) {
			var checked = input.checked;
			set_attribute(input, 'checked', null);
			input.checked = checked;
		}
	};

	/** @type {any} */ (input)[FORM_RESET_HANDLER] = remove_defaults;
	queue_micro_task(remove_defaults);
	add_form_reset_listener();
}

/**
 * @param {Element} element
 * @param {string} property
 * @param {any} value
 */
export function set_property(element, property, value) {
	var attributes = get_attributes(element);

	// Even `undefined` must be assigned on the first call, since DOM setters
	// can coerce it to a different value.
	if (property in attributes && attributes[property] === value) return;
	attributes[property] = value;

	// @ts-expect-error
	element[property] = value;
}

/** @param {Event} event */
function capture_output_reset(event) {
	var form = /** @type {HTMLFormElement} */ (event.target);
	if (Object.prototype.toString.call(form) !== '[object HTMLFormElement]') return;

	var pending = [];
	for (const element of get_form_elements(form)) {
		if (element.localName !== 'output') continue;
		var handler = /** @type {any} */ (element)[FORM_RESET_HANDLER];
		if (handler?.(event)) pending.push(handler);
	}
	if (pending.length) setTimeout(run_all, 0, pending);
}

/**
 * @param {HTMLOutputElement} output
 * @returns {(value: unknown) => void}
 */
export function output_text(output) {
	// A user clearing an editable output before hydration can leave a <br>.
	var node = output.firstChild;
	if (node && node.nodeType !== TEXT_NODE) return noop;
	if (node?.nextSibling?.nodeType === TEXT_NODE) {
		output.normalize();
		node = output.firstChild;
	}

	// Capture the text before an async expression can suspend.
	var rendered = node?.nodeValue ?? '';
	var expected = rendered;
	var default_value = '';
	/** @type {Event | undefined} */
	var input;
	var editing = false;
	/** @type {Event | undefined} */
	var reset;

	/** @param {Event} [event] */
	function on_reset(event) {
		if (reset && !reset.eventPhase) {
			if (!reset.defaultPrevented && output.value === default_value) {
				node = null;
				expected = default_value;
			}
			reset = undefined;
		}

		if (event || reset) {
			// Refresh the default during an onreset flush and on the way out.
			// After dispatch, another edit could also change the default.
			var next_default = output.defaultValue;
			var changed = event?.eventPhase === Event.BUBBLING_PHASE && default_value !== next_default;
			default_value = next_default;

			// Leave an unaccepted edit alone if reset won't change it.
			if (
				event &&
				event !== reset &&
				(changed || output.value === expected || output.value !== default_value)
			) {
				reset = event;
				return true;
			}
		}
	}

	// Typing over a selection can replace the text node. Leave rich content alone.
	output.addEventListener('input', (event) => {
		// Native events can flush during dispatch. For synchronous dispatch,
		// the delegated input handler queues its update after this listener.
		input = event;
		editing = true;
		queueMicrotask(() => {
			queueMicrotask(() => {
				editing = false;
			});
		});
		var first = output.firstChild;
		node = first?.nodeType === TEXT_NODE && !first.nextSibling ? first : null;
	});

	// Editability can change independently of the text. Watch the form if it
	// moves with this output, and its root if the output moves to another form.
	/** @type {any} */ (output)[FORM_RESET_HANDLER] = on_reset;
	/** @type {Node | undefined} */
	var root;
	function listen() {
		var target = output.getRootNode();
		if (root === target) return;
		root = target;
		// Form controls can be named addEventListener.
		var add = EventTarget.prototype.addEventListener;
		add.call(root, 'reset', capture_output_reset, true);
		add.call(root, 'reset', capture_output_reset);
		if (output.form) add.call(output.form, 'reset', capture_output_reset, true);
	}
	// A fragment's form owner may only be known after insertion, before onMount.
	if (output.isConnected) listen();
	else effect(listen);

	return (value) => {
		listen();
		var text = value == null ? '' : `${value}`;
		if (rendered === text) return;

		var editable = output.isContentEditable;
		if (editable) {
			// form.reset() can finish before the deferred handler runs.
			on_reset();
		}

		if (!node || !output.contains(node)) {
			var first = output.firstChild;
			if (first && (first.nodeType !== TEXT_NODE || first.nextSibling)) return;
			if (editable && first && first.nodeValue !== expected) {
				// A reset handler may replace the text before this update runs.
				if (reset?.eventPhase || first.nodeValue === text) rendered = text;
				return;
			}
			node = first;
		}

		if (editable) {
			var current = node?.nodeValue ?? '';
			if (current !== expected) {
				// An input handler accepted the edit. Don't move the caret.
				if (current === text) {
					rendered = expected = text;
					return;
				}
				// A handler may transform the edit instead of echoing it.
				if (!node || (!editing && !input?.eventPhase)) return;

				// Replacing the text moves the caret to the start on each keystroke.
				var selection = output.ownerDocument.getSelection();
				if (selection?.isCollapsed && selection.rangeCount) {
					var range =
						root?.nodeType === DOCUMENT_FRAGMENT_NODE &&
						'host' in root &&
						selection.getComposedRanges
							? selection.getComposedRanges({ shadowRoots: [/** @type {ShadowRoot} */ (root)] })[0]
							: selection.getRangeAt(0);
					if (range?.startContainer === node) {
						var offset = range.startOffset;
						node.nodeValue = rendered = expected = text;
						selection.collapse(
							node,
							offset === current.length ? text.length : Math.min(offset, text.length)
						);
						return;
					}
				}
			}
		}

		rendered = expected = text;
		if (node) node.nodeValue = text;
		else node = output.appendChild(create_text(text));
	};
}

/**
 * @param {Element} element
 * @param {any} value
 */
export function set_value(element, value) {
	var attributes = get_attributes(element);

	if (
		attributes.value ===
			(attributes.value =
				// treat null and undefined the same for the initial value
				value ?? undefined) ||
		// Only skip when `value` is a string (e.g. `<input>` / `<textarea>`): numeric
		// getters like `progress.value` and `meter.value` return a clamped number (or `0`
		// when unset), so `element.value === value` can match even when the underlying
		// attribute is stale or missing.
		(current_renderer == null &&
			typeof value === 'string' &&
			/** @type {any} */ (element).value === value)
	) {
		return;
	}

	set_element_value(element, value);
}

/**
 * @param {Element} element
 * @param {boolean} checked
 */
export function set_checked(element, checked) {
	var attributes = get_attributes(element);

	if (
		attributes.checked ===
		(attributes.checked =
			// treat null and undefined the same for the initial value
			checked ?? undefined)
	) {
		return;
	}

	set_element_checked(element, checked);
}

/**
 * @param {HTMLSelectElement} select
 * @param {any} value
 */
export function set_multiple(select, value) {
	var multiple = typeof value === 'string' || !!value;
	var attributes = get_attributes(select);
	if (attributes.multiple === multiple) return;

	var initial = !hydrating && attributes.multiple === undefined;
	attributes.multiple = multiple;

	if (select.multiple === multiple) return;

	// Removing `multiple` can keep the first selection, whereas parsing a
	// single select keeps the last. Only reconcile this on initial creation.
	var options = initial && !multiple ? select.selectedOptions : null;
	var last = options && options.length > 1 ? options[options.length - 1] : null;
	select.multiple = multiple;

	if (last && !last.selected) {
		// Don't dirty the option — a subsequent defaultValue must still win.
		last.defaultSelected = false;
		last.defaultSelected = true;
	}
}

/**
 * Applies the default checked property without influencing the current checked property.
 * @param {HTMLInputElement} element
 * @param {boolean} checked
 */
export function set_default_checked(element, checked) {
	set_element_default_checked(element, checked);
}

/**
 * @param {HTMLInputElement | HTMLTextAreaElement} element
 * @param {any} value
 * @param {boolean} [preserve] Whether to preserve a static value from the template
 */
export function set_default_value(element, value, preserve = true) {
	var attributes = get_attributes(element);
	var previous = attributes.defaultValue;
	value ??= null;
	if (previous === value) return;
	attributes.defaultValue = value;

	if (value === null && previous === undefined) {
		// An omitted default needs no write, except to clear the value from the
		// template or server markup without changing the current value.
		if (node_name(element) === INPUT_TAG && element.hasAttribute('value')) {
			var input = /** @type {HTMLInputElement} */ (element);
			if (hydrating) remove_input_defaults(input, true);
			else remove_input_value(input);
		} else if ((!hydrating || preserve) && element.defaultValue) {
			// Don't remove children that <svelte:element> still needs to hydrate.
			// Mark the textarea dirty before clearing its text to preserve the selection.
			var current = element.value;
			element.value = current;
			element.defaultValue = '';
		}
		return;
	}

	// Restore the implicit 'on' value of checkboxes and radios.
	if (value === null && !preserve && node_name(element) === INPUT_TAG) {
		element.removeAttribute('value');
		return;
	}

	if (preserve || (previous === null && element.hasAttribute('value'))) {
		// A new default can arrive before hydration cleanup runs.
		set_element_default_value(element, value ?? '');
	} else {
		element.defaultValue = value ?? '';
	}
}

/**
 * @param {Element} element
 * @param {string} attribute
 * @param {string | null} value
 * @param {boolean} [skip_warning]
 */
export function set_attribute(element, attribute, value, skip_warning) {
	var attributes = get_attributes(element);

	if (is_non_reflected_boolean_attribute(attribute) && attributes[IS_HTML]) {
		value = value || value === '' ? '' : null;
	}

	if (hydrating) {
		attributes[attribute] = get_attribute(element, attribute);

		if (
			attribute === 'src' ||
			attribute === 'srcset' ||
			(attribute === 'href' && node_name(element) === LINK_TAG)
		) {
			if (!skip_warning) {
				check_src_in_dev_hydration(element, attribute, value ?? '');
			}

			// If we reset these attributes, they would result in another network request, which we want to avoid.
			// We assume they are the same between client and server as checking if they are equal is expensive
			// (we can't just compare the strings as they can be different between client and server but result in the
			// same url, so we would need to create hidden anchor elements to compare them)
			return;
		}
	}

	var previous = attributes[attribute];
	if (previous === (attributes[attribute] = value)) return;

	if (value == null) {
		remove_attribute(element, attribute);
	} else if (typeof value !== 'string' && get_setters(element).has(attribute)) {
		// @ts-ignore
		element[attribute] = value;
	} else if (
		// while hydrating, skip a number or boolean whose string the server already rendered
		!(
			hydrating &&
			(typeof value === 'number' || typeof value === 'boolean') &&
			previous === String(value)
		)
	) {
		set_attribute_op(element, attribute, value);
	}
}

/**
 * @param {HTMLElement} node
 * @param {string} prop
 * @param {any} value
 */
export function set_custom_element_data(node, prop, value) {
	// custom renderer safe since we never emit this
	// We need to ensure that setting custom element props, which can
	// invoke lifecycle methods on other custom elements, does not also
	// associate those lifecycle methods with the current active reaction
	// or effect
	var previous_reaction = active_reaction;
	var previous_effect = active_effect;

	// If we're hydrating but the custom element is from Svelte, and it already scaffolded,
	// then it might run block logic in hydration mode, which we have to prevent.
	let was_hydrating = hydrating;
	if (hydrating) {
		set_hydrating(false);
	}

	set_active_reaction(null);
	set_active_effect(null);

	try {
		if (
			// `style` should use `set_attribute` rather than the setter
			prop !== 'style' &&
			// Don't compute setters for custom elements while they aren't registered yet,
			// because during their upgrade/instantiation they might add more setters.
			// Instead, fall back to a simple "an object, then set as property" heuristic.
			(setters_cache.has(get_attribute(node, 'is') || node_name(node)) ||
			// customElements may not be available in browser extension contexts
			!customElements ||
			customElements.get(get_attribute(node, 'is') || node_name(node).toLowerCase())
				? get_setters(node).has(prop)
				: value && typeof value === 'object')
		) {
			// @ts-expect-error
			node[prop] = value;
		} else {
			var lower = prop.toLowerCase();
			if (is_non_reflected_boolean_attribute(lower)) {
				// Preserve the distinction between false (absent) and "false" (present).
				prop = lower;
			} else if (value != null) {
				// Stringify to avoid populating the setters cache before the element has upgraded.
				value = String(value);
			}
			set_attribute(node, prop, value);
		}
	} finally {
		set_active_reaction(previous_reaction);
		set_active_effect(previous_effect);
		if (was_hydrating) {
			set_hydrating(true);
		}
	}
}

/**
 * Spreads attributes onto a DOM element, taking into account the currently set attributes
 * @param {Element & ElementCSSInlineStyle} element
 * @param {Record<string | symbol, any> | undefined} prev
 * @param {Record<string | symbol, any>} next New attributes - this function mutates this object
 * @param {string} [css_hash]
 * @param {boolean} [should_remove_defaults]
 * @param {boolean} [skip_warning]
 * @returns {Record<string, any>}
 */
function set_attributes(
	element,
	prev,
	next,
	css_hash,
	should_remove_defaults = false,
	skip_warning = false
) {
	var attributes = get_attributes(element);

	var is_custom_element = attributes[IS_CUSTOM_ELEMENT];
	var preserve_attribute_case = !attributes[IS_HTML];

	// If we're hydrating but the custom element is from Svelte, and it already scaffolded,
	// then it might run block logic in hydration mode, which we have to prevent.
	let is_hydrating_custom_element = hydrating && is_custom_element;
	if (is_hydrating_custom_element) {
		set_hydrating(false);
	}

	var current = prev || {};
	var is_option_element = node_name(element) === OPTION_TAG;
	var is_select_element = node_name(element) === SELECT_TAG;

	try {
		for (var key in prev) {
			// don't null our internal $$onX listeners
			if (!(key in next) && key[0] + key[1] !== '$$') {
				next[key] = null;
			}
		}

		if (next.class) {
			next.class = clsx(next.class);
		} else if (css_hash || next[CLASS]) {
			next.class = null; /* force call to set_class() */
		}

		if (next[STYLE]) {
			next.style ??= null; /* force call to set_style() */
		}

		var setters = get_setters(element);

		if (
			// the following logic only makes sense in a DOM environment
			current_renderer == null &&
			node_name(element) === INPUT_TAG &&
			'type' in next &&
			('value' in next || '__value' in next)
		) {
			var type = next.type;

			if (type !== current.type || (type === undefined && element.hasAttribute('type'))) {
				current.type = type;
				set_attribute(element, 'type', type, skip_warning);
			}
		}

		var multiple;

		// since key is captured we use const
		for (const key in next) {
			// let instead of var because referenced in a closure
			let value = next[key];

			// Up here because we want to do this for the initial value, too, even if it's undefined,
			// and this wouldn't be reached in case of undefined because of the equality check below
			if (is_option_element && key === 'value' && value == null) {
				// The <option> element is a special case because removing the value attribute means
				// the value is set to the text content of the option element, and setting the value
				// to null or undefined means the value is set to the string "null" or "undefined".
				// To align with how we handle this case in non-spread-scenarios, this logic is needed.
				// There's a super-edge-case bug here that is left in favor of smaller code size:
				// Because of the "set missing props to null" logic above, we can't differentiate
				// between a missing value and an explicitly set value of null or undefined. That means
				// that once set, the value attribute of an <option> element can't be removed. This is
				// a very rare edge case, and removing the attribute altogether isn't possible either
				// for the <option value={undefined}> case, so we're not losing any functionality here.
				// @ts-ignore
				element.value = element.__value = '';
				current[key] = value;
				continue;
			}

			if (is_select_element && current_renderer == null && key.toLowerCase() === 'multiple') {
				multiple = value;
				continue;
			}

			if (key === 'class') {
				var is_html = current_renderer == null && element.namespaceURI === NAMESPACE_HTML;
				set_class(element, is_html, value, css_hash, prev?.[CLASS], next[CLASS]);
				current[key] = value;
				current[CLASS] = next[CLASS];
				continue;
			}

			if (key === 'style') {
				set_style(element, value, prev?.[STYLE], next[STYLE]);
				current[key] = value;
				current[STYLE] = next[STYLE];
				continue;
			}

			if (
				key.length === 'defaultValue'.length &&
				(preserve_attribute_case ? key : normalize_attribute(key)) === 'defaultValue' &&
				!is_custom_element &&
				!is_select_element &&
				current_renderer == null
			) {
				current[key] = value;
				set_default_value(/** @type {HTMLInputElement} */ (element), value, false);
				continue;
			}

			var prev_value = current[key];

			// Skip if value is unchanged, unless it's `undefined` and the element still has the attribute
			if (value === prev_value && !(value === undefined && has_attribute(element, key))) {
				continue;
			}

			current[key] = value;

			var prefix = key[0] + key[1]; // this is faster than key.slice(0, 2)
			if (prefix === '$$') continue;

			// omit event handler attributes regardless of casing, matching SSR
			if (prefix !== 'on' && key.length > 2 && prefix.toLowerCase() === 'on') continue;

			if (prefix === 'on') {
				/** @type {{ capture?: true }} */
				const opts = {};
				const event_handle_key = '$$' + key;
				let event_name = key.slice(2);
				var is_delegated = current_renderer == null && can_delegate_event(event_name);

				if (is_capture_event(event_name)) {
					event_name = event_name.slice(0, -7);
					opts.capture = true;
				}

				if (!is_delegated && prev_value) {
					// Listening to same event but different handler -> our handle function below takes care of this
					// If we were to remove and add listeners in this case, it could happen that the event is "swallowed"
					// (the browser seems to not know yet that a new one exists now) and doesn't reach the handler
					// https://github.com/sveltejs/svelte/issues/11903
					if (value != null) continue;

					remove_event_listener(element, event_name, current[event_handle_key], opts);
					current[event_handle_key] = null;
				}

				if (is_delegated) {
					delegated(event_name, element, value);
					delegate([event_name]);
				} else if (value != null) {
					/**
					 * @this {any}
					 * @param {...any} args
					 */
					function handle(...args) {
						current[key].apply(this, args);
					}

					current[event_handle_key] = create_event(event_name, element, handle, opts);
				}
			} else if (key === 'style') {
				// avoid using the setter
				set_attribute(element, key, value);
			} else if (key === 'autofocus') {
				if (current_renderer == null) {
					autofocus(/** @type {HTMLElement} */ (element), value);
				} else {
					// In custom renderer mode, just set autofocus as a regular attribute
					if (value) {
						set_attribute_op(element, key, value);
					} else {
						remove_attribute(element, key);
					}
				}
			} else if (!is_custom_element && (key === '__value' || (key === 'value' && value != null))) {
				// @ts-ignore We're not running this for custom elements because __value is actually
				// how Lit stores the current value on the element, and messing with that would break things.
				element.__value = value;
				// we don't set the value if it hasn't changed. This supports invalid number inputs like `1e` because
				// 1. user types 1e
				// 2. the state is updated reading e.target.value which is ''
				// 3. the spreaded value is ''
				// 4. updating input.value would thus, clear the user value
				if (
					prev_value == null ||
					current_renderer != null ||
					// Only skip when `value` is a string (see `set_value` for why numeric getters
					// like `progress.value` and `meter.value` cannot use this shortcut)
					typeof value !== 'string' ||
					// @ts-ignore
					element.value !== value
				) {
					set_element_value(element, value);
				}
			} else if (key === 'selected' && is_option_element) {
				set_selected(/** @type {HTMLOptionElement} */ (element), value);
			} else {
				var name = key;
				if (!preserve_attribute_case) {
					name = normalize_attribute(name);

					// Preserve the case of custom setters, but not inherited properties like tabIndex
					if (
						is_custom_element &&
						name !== key &&
						setters.has(key) &&
						key !== key.toLowerCase() &&
						has_custom_setter(element, key)
					) {
						without_reactive_context(() => {
							// @ts-ignore
							element[key] = value;
						});
						if (key in attributes) attributes[key] = UNINITIALIZED;
						continue;
					}
				}

				var is_default = name === 'defaultValue' || name === 'defaultChecked';

				// A select's default value is represented by selected options, not a property.
				if (is_select_element && name === 'defaultValue') continue;

				if (value == null && !is_custom_element && !is_default) {
					attributes[name] = null;
					if ((name === 'value' || name === 'checked') && current_renderer == null) {
						// removing value/checked also removes defaultValue/defaultChecked — preserve
						let input = /** @type {HTMLInputElement} */ (element);
						const use_default = prev === undefined;
						if (name === 'value') {
							let previous = input.defaultValue;
							remove_attribute(input, name);
							set_element_default_value(input, previous);
							// @ts-ignore
							set_element_value(input, (input.__value = use_default ? previous : null));
						} else {
							let previous = input.defaultChecked;
							remove_attribute(input, name);
							set_element_default_checked(input, previous);
							set_element_checked(input, use_default ? previous : false);
						}
					} else {
						remove_attribute(element, key);
						if (name === 'value') {
							// @ts-ignore
							element.__value = null;
						}
					}
				} else if (is_default && current_renderer != null) {
					// Route through the renderer-aware abstraction so custom renderers
					// see defaultValue/defaultChecked as proper attributes
					if (name === 'defaultValue') {
						set_element_default_value(element, value);
					} else {
						set_element_default_checked(element, value);
					}
					// remove it from attributes's cache
					if (name in attributes) attributes[name] = UNINITIALIZED;
				} else if (
					is_default ||
					((is_custom_element || typeof value !== 'string') && setters.has(name))
				) {
					// @ts-ignore
					element[name] = value;
					// remove it from attributes's cache
					if (name in attributes) attributes[name] = UNINITIALIZED;
				} else if (current_renderer != null || typeof value !== 'function') {
					set_attribute(element, name, value, skip_warning);
				}
			}
		}

		// Check the normalized default after processing the spread, so e.g. `defaultvalue`
		// doesn't schedule a second cleanup during hydration.
		if (hydrating && should_remove_defaults && node_name(element) === INPUT_TAG) {
			if (!('defaultValue' in attributes || 'defaultChecked' in next)) {
				remove_input_defaults(/** @type {HTMLInputElement} */ (element));
			}
		}

		if (is_select_element && current_renderer == null) {
			// The template includes `multiple` even when the spread omits it.
			set_multiple(/** @type {HTMLSelectElement} */ (element), multiple);
		}
	} finally {
		if (is_hydrating_custom_element) {
			set_hydrating(true);
		}
	}

	return current;
}

/**
 * @param {Element & ElementCSSInlineStyle} element
 * @param {(...expressions: any) => Record<string | symbol, any>} fn
 * @param {Array<() => any>} sync
 * @param {Array<() => Promise<any>>} async
 * @param {Blocker[]} blockers
 * @param {string} [css_hash]
 * @param {boolean} [should_remove_defaults]
 * @param {boolean} [skip_warning]
 */
export function attribute_effect(
	element,
	fn,
	sync = [],
	async = [],
	blockers = [],
	css_hash,
	should_remove_defaults = false,
	skip_warning = false
) {
	flatten(blockers, sync, async, (values) => {
		/** @type {Record<string | symbol, any> | undefined} */
		var prev = undefined;

		/** @type {Record<symbol, Effect>} */
		var effects = {};

		var is_select = node_name(element) === SELECT_TAG;
		var inited = false;

		managed(() => {
			var next = fn(...values.map(get));
			/** @type {Record<string | symbol, any>} */
			var current = set_attributes(
				element,
				prev,
				next,
				css_hash,
				should_remove_defaults,
				skip_warning
			);

			if (inited && is_select) {
				var select = /** @type {HTMLSelectElement} */ (element);

				if ('defaultValue' in next) {
					set_default_select_value(select, next.defaultValue);
				}

				if ('value' in next) {
					select_option(select, next.value);
				}
			}

			for (let symbol of Object.getOwnPropertySymbols(effects)) {
				if (!next[symbol]) destroy_effect(effects[symbol]);
			}

			for (let symbol of Object.getOwnPropertySymbols(next)) {
				var n = next[symbol];

				if (symbol.description === ATTACHMENT_KEY && (!prev || n !== prev[symbol])) {
					if (effects[symbol]) destroy_effect(effects[symbol]);
					effects[symbol] = branch(() => attach(element, () => n));
				}

				current[symbol] = n;
			}

			prev = current;
		});

		if (is_select) {
			var select = /** @type {HTMLSelectElement} */ (element);

			effect(() => {
				var attrs = /** @type {Record<string | symbol, any>} */ (prev);

				if ('defaultValue' in attrs) {
					set_default_select_value(select, attrs.defaultValue);
				}

				select_option(select, attrs.value, true);
				init_select(select);
			});
		}

		inited = true;
	});
}

/**
 *
 * @param {Element} element
 */
function get_attributes(element) {
	return /** @type {Record<string | symbol, unknown>} **/ (
		/** @type {any} */ (element)[ATTRIBUTES_CACHE] ??= {
			[IS_CUSTOM_ELEMENT]: node_name(element).includes('-'),
			[IS_HTML]: current_renderer == null && element.namespaceURI === NAMESPACE_HTML
		}
	);
}

/**
 * @param {Element} element
 * @param {string} key
 */
function has_custom_setter(element, key) {
	var proto = element;
	while (proto && proto !== HTMLElement.prototype) {
		var descriptor = get_descriptor(proto, key);
		if (descriptor) return !!descriptor.set;
		proto = get_prototype_of(proto);
	}
	return false;
}

/** @type {Map<string, Set<string>>} */
var setters_cache = new Map();
var empty_setters = new Set();

/** @param {Element} element */
function get_setters(element) {
	// if we have a custom renderer we just skip the check all together
	if (current_renderer) return empty_setters;
	var is = get_attribute(element, 'is');
	var cache_key = is || node_name(element);
	var setters = setters_cache.get(cache_key);
	if (setters) return setters;
	setters = new Set();

	// an unregistered custom element can gain setters when it upgrades
	if (
		!customElements ||
		!(is || cache_key.includes('-')) ||
		customElements.get(is || cache_key.toLowerCase())
	) {
		setters_cache.set(cache_key, setters);
	}

	var descriptors;
	var proto = element; // In the case of custom elements there might be setters on the instance
	var element_proto = Element.prototype;

	// Stop at Element, from there on there's only unnecessary (and dangerous, like innerHTML) setters we're not interested in
	// Do not use constructor.name here as that's unreliable in some browser environments
	while (element_proto !== proto) {
		descriptors = get_descriptors(proto);

		for (var key in descriptors) {
			if (
				descriptors[key].set &&
				// better safe than sorry, we don't want spread attributes to mess with HTML content
				key !== 'innerHTML' &&
				key !== 'textContent' &&
				key !== 'innerText'
			) {
				setters.add(key);
			}
		}

		proto = get_prototype_of(proto);
	}

	return setters;
}

/**
 * @param {any} element
 * @param {string} attribute
 * @param {string} value
 */
function check_src_in_dev_hydration(element, attribute, value) {
	if (!DEV || current_renderer != null) return;
	if (attribute === 'srcset' && srcset_url_equal(element, value)) return;
	if (src_url_equal(get_attribute(element, attribute) ?? '', value)) return;

	w.hydration_attribute_changed({
		attribute,
		html: element.outerHTML.replace(element.innerHTML, element.innerHTML && '...'),
		value: String(value)
	});
}

/**
 * @param {string} element_src
 * @param {string} url
 * @returns {boolean}
 */
function src_url_equal(element_src, url) {
	if (element_src === url || current_renderer != null) return true;
	return new URL(element_src, document.baseURI).href === new URL(url, document.baseURI).href;
}

/** @param {string} srcset */
function split_srcset(srcset) {
	return srcset.split(',').map((src) => src.trim().split(' ').filter(Boolean));
}

/**
 * @param {HTMLSourceElement | HTMLImageElement} element
 * @param {string} srcset
 * @returns {boolean}
 */
function srcset_url_equal(element, srcset) {
	if (current_renderer != null) return true;
	var element_urls = split_srcset(element.srcset);
	var urls = split_srcset(srcset);

	return (
		urls.length === element_urls.length &&
		urls.every(
			([url, width], i) =>
				width === element_urls[i][1] &&
				// We need to test both ways because Vite will create an a full URL with
				// `new URL(asset, import.meta.url).href` for the client when `base: './'`, and the
				// relative URLs inside srcset are not automatically resolved to absolute URLs by
				// browsers (in contrast to img.src). This means both SSR and DOM code could
				// contain relative or absolute URLs.
				(src_url_equal(element_urls[i][0], url) || src_url_equal(url, element_urls[i][0]))
		)
	);
}
