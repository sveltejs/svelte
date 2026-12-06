import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		button.click();
		flushSync();
		await new Promise(requestAnimationFrame);

		// The intro holds the first inserted item at scale(0) throughout its delay.
		const [item] = target.querySelectorAll('div');
		assert.equal(item.getBoundingClientRect().width, 0);
		assert.equal(item.getBoundingClientRect().height, 0);

		// Moving that item produces a NaN FLIP duration, which should be skipped.
		button.click();
		flushSync();
		await new Promise(requestAnimationFrame);

		const items = target.querySelectorAll('div');
		assert.equal(items.length, 3);
		assert.equal(items[1], item);
		assert.equal(item.getBoundingClientRect().width, 0);
		assert.equal(item.getBoundingClientRect().height, 0);

		// Skipping FLIP must not abort the delayed scale intro or leave an animation behind.
		const animations = item.getAnimations();
		assert.equal(animations.length, 1);
		assert.equal(animations[0].effect?.getTiming().duration, 2000);
	}
});
