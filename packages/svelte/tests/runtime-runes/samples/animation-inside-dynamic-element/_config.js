import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],

	test({ assert, target, logs }) {
		for (const element of target.querySelectorAll('[id]')) {
			element.getBoundingClientRect = () => {
				const top = [...(element.parentNode?.children ?? [])].indexOf(element) * 30;
				return /** @type {DOMRect} */ ({ left: 0, right: 100, top, bottom: top + 20 });
			};
		}

		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());

		// the middle items don't move
		assert.deepEqual(logs.toSorted(), [
			'a1 -60',
			'a3 60',
			'b1 -60',
			'b3 60',
			'c1 -60',
			'c1-1 -60',
			'c1-3 60',
			'c2-1 -60',
			'c2-3 60',
			'c3 60',
			'c3-1 -60',
			'c3-3 60'
		]);
	}
});
