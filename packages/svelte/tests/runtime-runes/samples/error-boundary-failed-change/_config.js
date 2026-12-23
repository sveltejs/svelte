import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	transformError: () => 'oops',

	async test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		const [change, reset] = target.querySelectorAll('button');

		change.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<button>reset</button> a');

		// the new snippet is used the next time the children fail
		reset.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'b');
	}
});
