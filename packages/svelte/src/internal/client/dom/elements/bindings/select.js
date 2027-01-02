/** @import { Batch } from '../../../reactivity/batch.js' */
import { effect, teardown } from '../../../reactivity/effects.js';
import { is_selected, listen_to_event_and_reset_event } from './shared.js';
import { is } from '../../../proxy.js';
import { is_array } from '../../../../shared/utils.js';
import * as w from '../../../warnings.js';
import { current_batch, view_batch } from '../../../reactivity/batch.js';
import {
	has_attribute,
	remove_attribute,
	set_attribute as set_attribute_op,
	set_renderer_property
} from '../../operations.js';
import { current_renderer } from '../../../custom-renderer/state.js';
import { active_effect, untrack } from '../../../runtime.js';
import { hydrating } from '../../hydration.js';

/**
 * Sets the `selected` attribute on an option so form reset can restore it.
 * @param {HTMLOptionElement} option
 * @param {boolean} selected
 */
export function set_selected(option, selected) {
	if (current_renderer) {
		set_renderer_property(current_renderer, option, 'selected', selected);
		return;
	}

	var select = hydrating ? option.closest('select') : null;

	// This may rewrite the server's selection, so ask what the user did first. Options
	// they didn't touch still follow the attribute, and would change along with it.
	if (select !== null && changed_before_hydration(select)) {
		keep_selection(select, () => set_selected_attribute(option, selected));
	} else {
		set_selected_attribute(option, selected);
	}
}

/**
 * @param {HTMLOptionElement} option
 * @param {boolean} selected
 */
function set_selected_attribute(option, selected) {
	if (selected) {
		// The selected option could've changed via user selection, and
		// setting the value without this check would set it back.
		if (!has_attribute(option, 'selected')) {
			set_attribute_op(option, 'selected', '');
		}
	} else {
		remove_attribute(option, 'selected');
	}
}

/**
 * Runs `fn`, and undoes what it did to the current selection
 * @param {HTMLSelectElement} select
 * @param {() => void} fn
 */
function keep_selection(select, fn) {
	var index = select.selectedIndex;
	var selected = select.multiple ? new Set(select.selectedOptions) : null;

	fn();

	if (selected !== null) {
		for (var option of select.options) {
			var was_selected = selected.has(option);
			if (option.selected !== was_selected) option.selected = was_selected;
		}
	} else if (select.selectedIndex !== index) {
		select.selectedIndex = index;
	}
}

/**
 * Sets the options a form reset should restore. The first call selects
 * them if nothing has set a value, later calls leave the current selection alone.
 * @param {HTMLSelectElement} select
 * @param {any} value
 */
export function set_default_select_value(select, value) {
	var mounting = !('__defaultValue' in select);
	// @ts-expect-error
	if (!mounting && select.__defaultValue === value) return;
	// @ts-expect-error
	select.__defaultValue = value;
	// This rewrites the `selected` attributes, so ask what the user did before they change
	var changed = changed_before_hydration(select);
	apply_default_select_value(select, !mounting || '__value' in select || changed);
}

/**
 * Marks the options matching `__defaultValue` as selected. Without `preserve`
 * a newly matching option gets selected, as an inserted `<option selected>` would.
 * @param {HTMLSelectElement} select
 * @param {boolean} preserve
 */
function apply_default_select_value(select, preserve) {
	// @ts-expect-error
	var value = select.__defaultValue;
	var multiple = select.multiple;
	var values = multiple ? (value ?? []) : null;

	if (multiple && !is_array(values)) return;

	var update = () => {
		for (var option of select.options) {
			var option_value = get_option_value(option);
			set_selected_attribute(
				option,
				multiple
					? is_selected(/** @type {any[]} */ (values), option_value)
					: is(option_value, value)
			);
		}
	};

	if (preserve) {
		keep_selection(select, update);
	} else {
		update();
	}
}

/**
 * Selects the correct option(s) (depending on whether this is a multiple select)
 * @template V
 * @param {HTMLSelectElement} select
 * @param {V} value
 * @param {boolean} mounting
 */
export function select_option(select, value, mounting = false) {
	if (select.multiple) {
		// If value is null or undefined, keep the selection as is
		if (value == undefined) {
			return;
		}

		// If not an array, warn and keep the selection as is
		if (!is_array(value)) {
			return w.select_multiple_invalid_value();
		}

		// Otherwise, update the selection
		for (var option of select.options) {
			option.selected = is_selected(value, get_option_value(option));
		}

		return;
	}

	for (option of select.options) {
		var option_value = get_option_value(option);
		if (is(option_value, value)) {
			// In Firefox, arrow keys otherwise continue from the previous selection.
			// Reassigning the same index would scroll it back into view.
			if (select.size > 1 && !option.selected) {
				select.selectedIndex = option.index;
			} else {
				option.selected = true;
			}
			return;
		}
	}

	if (!mounting || value !== undefined) {
		select.selectedIndex = -1; // no option should be selected
	}
}

/**
 * Whether the DOM selection differs from the server-rendered one, which can only
 * be a selection the user made before hydration finished (SSR emits `selected`
 * on the matching option, so a mismatch is theirs).
 * @param {HTMLSelectElement} select
 */
function select_selection_changed(select) {
	var options = Array.from(select.options);
	if (select.multiple) {
		return options.some((option) => option.selected !== option.defaultSelected);
	}
	var index = options.reduce((index, option, i) => (option.defaultSelected ? i : index), -1);
	// A single-row select implicitly selects its first enabled option. `:disabled` would
	// also match every option of a disabled select, which the browser does select from.
	if (index === -1 && select.size <= 1) {
		index = options.findIndex(
			(option) =>
				!option.disabled &&
				!(/** @type {HTMLOptGroupElement | null} */ (option.closest('optgroup'))?.disabled)
		);
	}
	return select.selectedIndex !== index;
}

/**
 * Whether the user had changed each hydrated select. Kept, because the answer comes
 * from the `selected` attributes, and `defaultValue` rewrites those.
 * @type {WeakMap<HTMLSelectElement, boolean>}
 */
var user_selections = new WeakMap();

/**
 * One-way selects whose missed events were replayed, or don't have to
 * be anymore because the app has heard of a newer selection since
 * @type {WeakSet<HTMLSelectElement>}
 */
var settled = new WeakSet();

/**
 * One-way selects whose missed events are about to be replayed
 * @type {WeakSet<HTMLSelectElement>}
 */
var replaying = new WeakSet();

/**
 * Only looks at the selection while hydrating. Bindings and effects that had to
 * wait until after that get the answer that was noted then.
 * @param {HTMLSelectElement} select
 */
function changed_before_hydration(select) {
	var changed = user_selections.get(select);
	if (changed === undefined && hydrating) {
		user_selections.set(select, (changed = select_selection_changed(select)));

		if (changed) {
			// Handlers can already be listening while an `await` holds back the value
			var settle = () => {
				settled.add(select);
				replaying.delete(select);
			};
			select.addEventListener('input', settle, { once: true });
			select.addEventListener('change', settle, { once: true });
		}
	}
	return changed === true;
}

/**
 * The one-way `<select {value}>` update: normally assigns the DOM value and
 * re-selects the matching option. While hydrating, a selection the user already
 * made wins over the server value instead: their `input` and `change` went unheard
 * (no listener was attached yet), so replay them - the app's handler adopts the DOM
 * selection into state - and leave the DOM alone.
 * @template V
 * @param {HTMLSelectElement} select
 * @param {V} value
 * @param {boolean} [reactive] whether this is called again when the value changes
 */
export function set_select_value_preserving_user_selection(select, value, reactive = false) {
	// The template effect can run again after this, and must not replay it twice.
	// `user_selections` stays as it is, `defaultValue` may still have to look at it.
	if (changed_before_hydration(select) && !settled.has(select)) {
		settled.add(select);
		replaying.add(select);
		// Like after any other selection, `__value` is the app's value until a handler updates
		// it. If the app already has the user's value, this won't be called again to set it.
		if (!reactive || value !== undefined) {
			// @ts-expect-error
			select.__value = value;
		}
		var selected = Array.from(select.selectedOptions);
		// The template effect runs before the app's handlers are
		// registered, so the replay has to wait for init to finish.
		queueMicrotask(() => {
			if (!replaying.delete(select)) return;
			// The app may have selected something else since, which isn't the user's change
			var current = select.selectedOptions;
			if (current.length !== selected.length || selected.some((option) => !option.selected)) return;
			for (var type of ['input', 'change']) {
				// It may have been removed in the meantime, by the `input` handler for example
				if (select.isConnected) select.dispatchEvent(new Event(type, { bubbles: true }));
			}
		});
		return;
	}

	// The app has set another value before it could hear about the user's
	replaying.delete(select);

	// A reactive value that starts out undefined leaves the browser's own selection alone
	if (reactive && value === undefined && !('__value' in select)) return;

	// @ts-expect-error `__value` keeps `null` and `undefined`, for when the options change
	select.value = (select.__value = value) ?? '';
	select_option(select, value);
}

/**
 * Sets up a mutation observer to sync the current selection
 * and default to the dom when the options change, for example
 * when they are inside an `#each` block. Called once per `<select>`,
 * by the compiled output or by `attribute_effect` for spreads.
 * @param {HTMLSelectElement} select
 */
export function init_select(select) {
	// A binding or value that is applied after hydration can no longer find this out
	changed_before_hydration(select);

	var observer = new MutationObserver((entries) => {
		// Mutations related to `<selectedcontent>` can never affect the option list.
		// Reacting to them could revert a user-initiated selection change, because the
		// records are delivered as soon as any listener returns (e.g. a delegated `input`
		// handler), which can happen before the `change` handler has updated `__value`
		if (entries.every(is_selectedcontent_mutation)) return;

		if ('__defaultValue' in select) {
			apply_default_select_value(select, replaying.has(select));
		}

		// Until the app has heard about the user's selection, `__value` is out of date
		if ('__value' in select && !replaying.has(select)) {
			select_option(select, select.__value);
		}
		// Deliberately don't update the potential binding value,
		// the model should be preserved unless explicitly changed
	});

	observer.observe(select, {
		// Listen to option element changes
		childList: true,
		subtree: true, // because of <optgroup>
		// Listen to option element value attribute changes
		// (doesn't get notified of select value changes,
		// because that property is not reflected as an attribute)
		attributes: true,
		attributeFilter: ['value']
	});

	teardown(() => {
		observer.disconnect();
	});
}

/**
 * @param {HTMLSelectElement} select
 * @param {() => unknown} get
 * @param {(value: unknown) => void} set
 * @returns {void}
 */
export function bind_select_value(select, get, set = get) {
	var batches = new WeakSet();
	var mounting = true;

	/** @param {true} [is_reset] */
	var handler = (is_reset) => {
		var query = is_reset ? '[selected]' : ':checked';
		/** @type {unknown} */
		var value;

		if (select.multiple) {
			value = [].map.call(select.querySelectorAll(query), get_option_value);
		} else {
			/** @type {HTMLOptionElement | null} */
			var selected_option =
				select.querySelector(query) ??
				// will fall back to first non-disabled option if no option is selected
				select.querySelector('option:not([disabled])');
			value = selected_option && get_option_value(selected_option);
		}

		set(value);

		// @ts-ignore
		select.__value = value;

		if (current_batch !== null) {
			batches.add(current_batch);
		}
	};

	listen_to_event_and_reset_event(select, 'change', handler);

	// This can run inside an effect, which must not depend on what `get` and `set` read
	if (changed_before_hydration(select) && untrack(() => has_selected_values(select, get()))) {
		untrack(handler);
		// The effect below can return early if the user is still in the select
		mounting = false;
	}

	// Needs to be an effect, not a render_effect, so that in case of each loops the logic runs after the each block has updated
	effect(() => {
		var value = get();

		if (select === document.activeElement) {
			// Don't update the <select> if it is focused. We can get here if, for example,
			// an update is deferred because of async work depending on the select:
			//
			// <select bind:value={selected}>...</select>
			// <p>{await find(selected)}</p>
			if (batches.has(/** @type {Batch} */ (view_batch))) {
				// Still track mutations to the new selection without writing to the DOM.
				if (select.multiple && is_array(value)) {
					for (let i = 0; i < value.length; i++) void value[i];
				}
				return;
			}
		}

		select_option(select, value, mounting);

		// Mounting and value undefined -> take selection from dom
		if (mounting && value === undefined) {
			/** @type {HTMLOptionElement | null} */
			var selected_option = select.querySelector(':checked');
			if (selected_option !== null) {
				value = get_option_value(selected_option);
				set(value);
			}
		}

		// @ts-ignore
		select.__value = value;
		mounting = false;
	});
}

/** @param {HTMLOptionElement} option */
function get_option_value(option) {
	// __value only exists if the <option> has a value attribute
	if ('__value' in option) {
		return option.__value;
	} else {
		return option.value;
	}
}

/**
 * Whether the values of the selected options are known. Options that are still waiting
 * for an `await` only have the server's string, which must not end up in, say, a number.
 * @param {HTMLSelectElement} select
 * @param {unknown} current the bound value
 */
function has_selected_values(select, current) {
	// An option with static text never gets a `__value`, and looks just like one whose text is
	// still waiting. If anything is, only bound strings tell us that the options are strings.
	var values = is_array(current) ? current : [current];
	var is_text =
		!active_effect?.b?.local_pending_count ||
		(values.length > 0 && values.every((value) => typeof value === 'string'));

	return Array.from(select.selectedOptions).every(
		(option) => '__value' in option || (is_text && !has_attribute(option, 'value'))
	);
}

/**
 * Returns `true` if the mutation stems from the browser mirroring the selected
 * option's content into `<selectedcontent>`, or from us replacing the
 * `<selectedcontent>` element with a clone of itself
 * @param {MutationRecord} entry
 */
function is_selectedcontent_mutation(entry) {
	if (/** @type {Element} */ (entry.target).closest('selectedcontent') !== null) {
		return true;
	}

	if (entry.type === 'childList') {
		var nodes = [...entry.addedNodes, ...entry.removedNodes];
		return nodes.length > 0 && nodes.every((node) => node.nodeName === 'SELECTEDCONTENT');
	}

	return false;
}
