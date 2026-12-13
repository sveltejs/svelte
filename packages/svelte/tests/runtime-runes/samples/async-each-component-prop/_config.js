import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [add, reverse, remove] = target.querySelectorAll('button');
		const outputs = target.querySelectorAll('output');

		/** @param {string[]} labels */
		function check(labels) {
			for (const output of outputs) {
				assert.htmlEqual(output.innerHTML, labels.map((label) => `<li>${label}</li>`).join(''));
			}
		}

		check(['a']);

		for (let i = 2; i <= 4; i++) {
			add.click();
			await tick();
			check(['a', 'b', 'c', 'd'].slice(0, i));
		}

		reverse.click();
		await tick();
		check(['d', 'c', 'b', 'a']);

		for (let i = 1; i <= 4; i++) {
			remove.click();
			await tick();
			check(['d', 'c', 'b', 'a'].slice(i));
		}

		add.click();
		await tick();
		check(['a']);
	}
});
