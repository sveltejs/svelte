import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [increment, resolve] = target.querySelectorAll('button');

		resolve.click();
		await tick();

		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '<h2>title 0</h2><p>pending: 0</p>');

		/** @type {string[]} */
		const log = [];
		// Observe the committing flush, not just the eventually settled DOM.
		const observer = new MutationObserver(() => {
			log.push(output.innerHTML);
		});
		observer.observe(target, { childList: true, subtree: true, characterData: true });

		try {
			increment.click();
			await tick();
			assert.htmlEqual(log[0], '<h2>title 0</h2><p>pending: 3</p>');
			log.length = 0;

			resolve.click();
			await tick();
			assert.equal(log.length, 2, log.join('\n'));
			assert.htmlEqual(log[0], '<h2>title 0</h2><p>pending: 2</p>');
			assert.htmlEqual(log[1], '<h2>title 1</h2><p>pending: 0</p>');
		} finally {
			observer.disconnect();
		}
	}
});
