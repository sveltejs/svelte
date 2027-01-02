import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [refresh, reload, resolve, finish] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '0 / 0');

		// Reloading the same id while the refresh is pending sees the previous promise.
		// The refresh's result must survive, whether it settles before or after commit.
		refresh.click();
		await tick();
		reload.click();
		await tick();
		resolve.click();
		await tick();
		finish.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1 / 1');

		refresh.click();
		await tick();
		reload.click();
		await tick();
		finish.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'pending / 2');
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '2 / 2');
	}
});
