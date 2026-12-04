import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();

		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '1000 1000 0 false');

		button.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '900 900 100 true');
	}
});
