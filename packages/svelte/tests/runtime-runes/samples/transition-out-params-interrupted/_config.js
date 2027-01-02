import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, raf, target }) {
		const [toggle, change] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => toggle.click());
		raf.tick(50);
		assert.htmlEqual(output.innerHTML, '<p data-x="0.5">hello</p>');

		// interrupt the outro
		flushSync(() => toggle.click());
		assert.htmlEqual(output.innerHTML, '<p data-x="0">hello</p>');

		// the next outro should use the current params
		flushSync(() => change.click());
		flushSync(() => toggle.click());
		raf.tick(100);
		assert.htmlEqual(output.innerHTML, '<p data-x="5">hello</p>');

		raf.tick(150);
		assert.htmlEqual(output.innerHTML, '');
	}
});
