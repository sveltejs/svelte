import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	transformError: () => 'oops',

	async test({ assert, target }) {
		const [fork, discard, commit] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		assert.htmlEqual(output.innerHTML, 'a');

		fork.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'a');

		discard.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'a');

		fork.click();
		await tick();
		commit.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'b');
	}
});
