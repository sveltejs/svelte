/** @import { Blocker } from '../../reactivity/async.js' */
import { flatten } from '../../reactivity/async.js';
import { effect, teardown } from '../../reactivity/effects.js';
import { get } from '../../runtime.js';
import { hydrating } from '../hydration.js';

/** @type {{ text: string }[]} */
const titles = [];

/** @type {string | null} */
let fallback = null;

/**
 * @param {(...values: any[]) => string} get_title
 * @param {Array<() => any>} [sync]
 * @param {Array<() => Promise<any>>} [async]
 * @param {Blocker[]} [blockers]
 */
export function title(get_title, sync, async, blockers) {
	const hydrated = hydrating;
	/** @type {{ text: string } | undefined} */
	let entry;

	/** @param {any[]} values */
	function update(...values) {
		const text = `${get_title(...values)}`;

		// Register only once the batch commits. Updates don't change precedence.
		if (!entry) {
			if (titles.length === 0) {
				// During hydration the existing title is ours, not the host page's.
				fallback = hydrated ? null : (document.head.querySelector('title')?.textContent ?? null);
			}

			entry = { text };
			titles.push(entry);
		} else {
			entry.text = text;
		}

		if (titles[titles.length - 1] === entry) {
			document.title = text;
		}
	}

	if (sync || async || blockers) {
		flatten(blockers ?? [], sync ?? [], async ?? [], (values) => {
			effect(() => update(...values.map(get)));
		});
	} else {
		effect(update);
	}

	teardown(() => {
		if (!entry) return;

		const index = titles.indexOf(entry);
		titles.splice(index, 1);

		if (index !== titles.length) return;

		if (index > 0) {
			document.title = titles[index - 1].text;
		} else if (fallback !== null) {
			document.title = fallback;
			fallback = null;
		} else {
			document.head.querySelector('title')?.remove();
		}
	});
}
