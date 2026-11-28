import assert from 'node:assert';
import * as $ from 'svelte/internal/client';
import { block } from '../../../../packages/svelte/src/internal/client/reactivity/effects.js';

const ARRAY_SIZE = 1000;

// Like `repeated_deps`, but the reads happen in a block effect, as with
// e.g. a keyed `{#each}` block that reads the key of every item
export default () => {
	const signals = Array.from({ length: ARRAY_SIZE }, (_, i) => $.state(i));
	const order = $.state(0);
	let total = 0;

	const destroy = $.effect_root(() => {
		block(() => {
			const ord = $.get(order);
			let sum = 0;
			for (let i = 0; i < ARRAY_SIZE; i++) {
				sum += /** @type {number} */ ($.get(signals[(i + ord) % ARRAY_SIZE]));
			}
			total = sum;
		});
	});

	return {
		destroy,
		run() {
			for (let i = 0; i < 5; i++) {
				$.flush(() => $.set(order, i));
				assert.equal(total, (ARRAY_SIZE * (ARRAY_SIZE - 1)) / 2);
			}
		}
	};
};
