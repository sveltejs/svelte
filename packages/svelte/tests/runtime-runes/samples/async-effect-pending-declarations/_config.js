import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [show, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		show.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>pending: 1</p>');

		/** @type {string[]} */
		const log = [];
		const observer = new MutationObserver(() => log.push(output.innerHTML));
		observer.observe(output, { childList: true, subtree: true, characterData: true });

		try {
			resolve.click();
			await tick();
			assert.equal(log.length, 1, log.join('\n'));
			assert.htmlEqual(log[0], '<h2>TITLE title</h2><p>pending: 0</p>');
		} finally {
			observer.disconnect();
		}
	}
});
