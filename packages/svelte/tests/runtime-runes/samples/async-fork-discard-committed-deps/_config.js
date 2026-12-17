import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		const [a, b, commit, discard, change, reset, wait, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// Discarding B must not disconnect the item displayed by A, whether or not
		// there is also an unrelated pending batch.
		for (const pending of [false, true]) {
			if (pending) {
				reset.click();
				await tick();
				wait.click();
				await tick();
			}

			a.click();
			b.click();
			await tick();
			assert.htmlEqual(output.innerHTML, 'no');

			commit.click();
			await tick();
			assert.htmlEqual(output.innerHTML, 'yes');

			discard.click();
			await tick();
			change.click();
			await tick();
			assert.htmlEqual(output.innerHTML, 'no');
		}

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'no');
	}
});
