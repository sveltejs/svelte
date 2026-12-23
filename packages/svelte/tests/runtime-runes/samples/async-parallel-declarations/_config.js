import { tick } from 'svelte';
import { test } from '../../test';

const html = '<p>3: start 1, start 2, end 1, end 2, start 3, end 3</p>';

export default test({
	mode: ['async-server', 'client', 'hydrate'],
	ssrHtml: html,
	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, html);
	}
});
