import { tick } from 'svelte';
import { test } from '../../test';

const html = '<p>1</p> <p>1</p> <div><p>2 2</p></div>';

export default test({
	mode: ['async-server', 'client', 'hydrate'],
	ssrHtml: html,
	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, html);
	}
});
