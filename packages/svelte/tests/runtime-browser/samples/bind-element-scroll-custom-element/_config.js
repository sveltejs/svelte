import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	skip_mode: ['server', 'hydrate'],

	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [panel] = target.querySelectorAll('scroll-panel');
		const [output] = target.querySelectorAll('output');

		assert.equal(panel.scrollTop, 100);
		assert.equal(output.textContent, '100');

		const scrolled = new Promise((fulfil) =>
			panel.addEventListener('scroll', fulfil, { once: true })
		);
		panel.scrollTop = 150;
		await scrolled;
		flushSync();
		assert.equal(output.textContent, '150');

		flushSync(() => button.click());
		assert.equal(panel.scrollTop, 20);
	}
});
