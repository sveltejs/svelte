import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [increment, resolve] = target.querySelectorAll('button');

		resolve.click();
		await tick();

		const [output] = target.querySelectorAll('output');
		assert.equal(target.querySelector('h2')?.textContent, 'title 0');
		assert.htmlEqual(output.innerHTML, '0');

		/** @type {string[]} */
		const log = [];
		const observer = new MutationObserver(() => {
			if (target.querySelector('h2')?.textContent === 'title 1' && !log.length) {
				log.push(`pending: ${output.textContent}`);
			}
		});
		observer.observe(target, { childList: true, subtree: true, characterData: true });

		try {
			increment.click();
			await tick();
			resolve.click();
			await tick();
		} finally {
			observer.disconnect();
		}

		assert.equal(target.querySelector('h2')?.textContent, 'title 1');
		assert.htmlEqual(output.innerHTML, '0');
		// Observe the committing flush, not just the eventually settled DOM.
		assert.deepEqual(log, ['pending: 0']);
	}
});
