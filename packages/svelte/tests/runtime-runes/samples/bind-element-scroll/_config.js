import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	ssrHtml: `
		<section></section><output></output><button>toggle</button>
	`,

	test({ assert, target, window, logs }) {
		const [section] = target.querySelectorAll('section');
		const [output] = target.querySelectorAll('output');
		const [button] = target.querySelectorAll('button');

		assert.equal(output.textContent, '0');
		section.scrollLeft = 20;
		section.scrollTop = 10;
		flushSync(() => section.dispatchEvent(new window.Event('scroll')));
		assert.deepEqual(logs, [20, 10]);
		assert.equal(output.textContent, '10');

		flushSync(() => button.click());
		section.scrollTop = 20;
		flushSync(() => section.dispatchEvent(new window.Event('scroll')));
		assert.equal(output.textContent, '10');

		flushSync(() => button.click());
		assert.equal(target.querySelector('section')?.scrollTop, 10);
	}
});
