import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		const [color, border, top, width] = target.querySelectorAll('button');
		const [background, borders, padding, logical, all, resized, custom] =
			target.querySelectorAll('div');

		// not touched by any change, so this has to survive every update
		padding.style.width = '50px';

		flushSync(() => color.click());
		assert.equal(background.style.backgroundColor, 'blue');
		assert.equal(background.style.backgroundSize, 'cover');

		flushSync(() => border.click());
		assert.equal(borders.style.borderLeftWidth, '2px');
		assert.equal(borders.style.borderTopWidth, '5px');
		assert.equal(borders.style.getPropertyPriority('border-top-width'), 'important');

		assert.equal(padding.style.paddingTop, '20px');
		all.style.width = '80px';
		flushSync(() => top.click());
		assert.equal(padding.style.padding, '10px');
		assert.equal(padding.style.width, '50px');
		assert.equal(getComputedStyle(logical).paddingLeft, '20px');
		assert.equal(getComputedStyle(all).paddingLeft, '0px');
		assert.equal(all.style.width, '80px');

		resized.style.height = '80px';
		custom.style.width = '80px';
		flushSync(() => width.click());
		assert.equal(getComputedStyle(resized).height, '80px');
		assert.equal(custom.style.width, '80px');
	}
});
