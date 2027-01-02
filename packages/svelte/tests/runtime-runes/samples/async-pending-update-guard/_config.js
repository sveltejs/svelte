import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [login, show, edit] = target.querySelectorAll('button');

		for (const button of [login, show, edit]) {
			button.click();
			await tick();
		}

		assert.deepEqual(logs, ['A', 'Alice0', 'Alice1']);
	}
});
