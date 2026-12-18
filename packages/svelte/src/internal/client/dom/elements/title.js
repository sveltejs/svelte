/** @import { Blocker } from '../../reactivity/async.js' */
import { flatten } from '../../reactivity/async.js';
import { effect, on_resume, teardown } from '../../reactivity/effects.js';
import { get } from '../../runtime.js';
import { take_title_marker } from '../hydration.js';

/** @typedef {{ text?: string, visible: boolean }} Title */

/** @type {Title[]} */
const titles = [];

/** @type {Title | undefined} */
let current;

/** @type {HTMLTitleElement | null} */
let element = null;

/** @type {string | null} */
let fallback = null;

/** @param {Title} changed */
function reconcile(changed) {
	for (let i = titles.length - 1; i >= 0; i--) {
		const next = titles[i];
		if (!next.visible || next.text === undefined) continue;
		if (next === current && changed !== current) return;

		// The host may have replaced the node since our last write.
		if (element?.parentNode !== document.head) {
			element = document.head.querySelector('title');
			fallback = element && !take_title_marker(element) ? element.textContent : null;
			element ??= document.head.appendChild(document.createElement('title'));
		}
		current = next;
		element.textContent = next.text;
		return;
	}

	if (!element) return;
	if (fallback === null) {
		element.remove();
	} else {
		element.textContent = fallback;
	}
	element = fallback = null;
	current = undefined;
}

/**
 * @param {(...values: any[]) => string} get_title
 * @param {Array<() => any>} [sync]
 * @param {Array<() => Promise<any>>} [async]
 * @param {Blocker[]} [blockers]
 */
export function title(get_title, sync, async, blockers) {
	// Reserve the position synchronously. A blocker can delay the first update
	// without changing the order of titles in the fragment.
	/** @type {Title} */
	const entry = { visible: true };
	titles.push(entry);

	/** @param {any[]} values */
	function update(...values) {
		entry.text = `${get_title(...values)}`;
		reconcile(entry);
	}

	const cleanup = teardown(() => {
		titles.splice(titles.indexOf(entry), 1);
		if (current === entry) reconcile(entry);
	});

	on_resume(cleanup, (visible) => {
		if (entry.visible === visible) return;
		entry.visible = visible;
		reconcile(entry);
	});

	if (sync || async || blockers) {
		flatten(blockers ?? [], sync ?? [], async ?? [], (values) => {
			effect(() => update(...values.map(get)));
		});
	} else {
		effect(update);
	}
}
