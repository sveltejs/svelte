import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['async-server', 'client', 'hydrate'],
	ssrHtml: '<button>42</button>',

	async test({ assert, target }) {
		await tick();
		const [button] = target.querySelectorAll('button');
		assert.equal(button.textContent, '42');
		button.click();
		await tick();
		assert.equal(button.textContent, '44');
	}
});
