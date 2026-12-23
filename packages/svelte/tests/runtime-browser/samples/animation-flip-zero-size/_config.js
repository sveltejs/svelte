import { flushSync } from 'svelte';
import { assert_ok, test } from '../../assert';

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

		// Moving that item animates `translate` without producing a NaN duration or
		// aborting the delayed scale intro.
		button.click();
		flushSync();
		await new Promise(requestAnimationFrame);

		const items = target.querySelectorAll('div');
		assert.equal(items.length, 3);
		assert.equal(items[1], item);
		assert.equal(item.getBoundingClientRect().width, 0);
		assert.equal(item.getBoundingClientRect().height, 0);

		const animations = item.getAnimations();
		assert.equal(animations.length, 2);
		assert_ok(animations.some((a) => a.effect?.getTiming().duration === 2000));
		assert_ok(
			animations.some((a) =>
				/** @type {KeyframeEffect | null} */ (a.effect)
					?.getKeyframes()
					.some((keyframe) => 'translate' in keyframe)
			)
		);
	}
});
