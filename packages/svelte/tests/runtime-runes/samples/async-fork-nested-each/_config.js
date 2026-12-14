import { tick } from 'svelte';
import { test } from '../../test';

// Revealing the outer branch must not destroy the fork's items. Only adopting
// them outside the fork requires another load, since the results are fork-local.
export default test({
	async test({ assert, target, logs }) {
		const [preload, reveal, list, commit, discard, reset] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const empty = '<span></span>';
		const full = '<span><b>1</b><b>2</b></span>';

		/** @param {HTMLButtonElement} button @param {string} html @param {string[]} [loads] */
		async function step(button, html, loads = []) {
			button.click();
			await tick();
			assert.htmlEqual(output.innerHTML, html);
			assert.deepEqual(logs.splice(0), loads);
		}

		for (const finish of [commit, discard]) {
			await step(preload, '', ['load 1', 'load 2']);
			await step(reveal, empty);
			await step(finish, finish === commit ? full : empty);
			await step(reset, '');

			await step(preload, '', ['load 1', 'load 2']);
			await step(reveal, empty);
			await step(list, full, ['load 1', 'load 2']);
			await step(finish, full);
			await step(reset, '');
		}
	}
});
