import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	ssrHtml: `
		<section id="list"></section><output></output><button>toggle</button>
	`,

	test({ assert, target, window, logs }) {
		const [section] = target.querySelectorAll('section');
		const [output] = target.querySelectorAll('output');
		const [button] = target.querySelectorAll('button');

		assert.deepEqual(logs, ['get', 'get', '0', 'get']);
		section.scrollTop = 10;
		flushSync(() => section.dispatchEvent(new window.Event('scroll')));
		assert.equal(output.textContent, '10');

		flushSync(() => button.click());
		section.scrollTop = 20;
		flushSync(() => section.dispatchEvent(new window.Event('scroll')));
		assert.equal(output.textContent, '10');

		flushSync(() => button.click());
		assert.equal(target.querySelector('section')?.scrollTop, 10);
	}
});
