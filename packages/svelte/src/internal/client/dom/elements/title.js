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

/** @type {string | null} */
let fallback = null;

/** @param {Title} changed */
function reconcile(changed) {
	for (let i = titles.length - 1; i >= 0; i--) {
		const next = titles[i];
		if (!next.visible || next.text === undefined) continue;
		if (next === current && changed !== current) return;

		if (!current) {
			const title = document.head.querySelector('title');
			fallback = title && !take_title_marker(title) ? title.textContent : null;
		}
		current = next;
		document.title = next.text;
		return;
	}

	if (!current) return;
	current = undefined;
	if (fallback !== null) {
		document.title = fallback;
		fallback = null;
	} else {
		document.head.querySelector('title')?.remove();
	}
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
