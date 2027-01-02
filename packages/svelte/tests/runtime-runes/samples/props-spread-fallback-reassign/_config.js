import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [child, replace, supply] = target.querySelectorAll('button');
		assert.htmlEqual(child.innerHTML, '0:a');

		child.click();
		await tick();
		assert.htmlEqual(child.innerHTML, '0:b');

		replace.click();
		await tick();
		assert.htmlEqual(child.innerHTML, '1:b');

		supply.click();
		await tick();
		assert.htmlEqual(child.innerHTML, '2:c');

		replace.click();
		await tick();
		assert.htmlEqual(child.innerHTML, '1:a');
	}
});
