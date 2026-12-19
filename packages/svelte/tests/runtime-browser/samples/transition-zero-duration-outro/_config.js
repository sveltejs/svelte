import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());

		// The final keyframe must be in effect at outroend, before the element is removed.
		const [pre] = target.querySelectorAll('pre');
		const frames = JSON.parse(pre.innerText);
		assert.equal(frames.at(-1).computedOffset, 1);
		assert.equal(frames.at(-1).opacity, '0');
		assert.equal(target.querySelector('p'), null);
	}
});
