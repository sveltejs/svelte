import assert from 'node:assert';
import * as $ from 'svelte/internal/client';
import { block } from '../../../../packages/svelte/src/internal/client/reactivity/effects.js';

const ARRAY_SIZE = 1000;

// Like `block_deps`, but the block creates an effect after each read, as
// e.g. a keyed `{#each}` block does for each item
export default () => {
	const signals = Array.from({ length: ARRAY_SIZE }, (_, i) => $.state(i));
	const order = $.state(0);
	let total = 0;

	const destroy = $.effect_root(() => {
		block(() => {
			const ord = $.get(order);
			total = 0;
			for (let i = 0; i < ARRAY_SIZE; i++) {
				const value = /** @type {number} */ ($.get(signals[(i + ord) % ARRAY_SIZE]));
				$.render_effect(() => {
					total += value;
				});
			}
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
