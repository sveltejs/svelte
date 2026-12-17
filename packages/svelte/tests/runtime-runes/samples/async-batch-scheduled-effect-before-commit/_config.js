import { settled } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '0:false');

		button.click();
		await settled();

		assert.htmlEqual(output.innerHTML, '1:true');
	}
});
