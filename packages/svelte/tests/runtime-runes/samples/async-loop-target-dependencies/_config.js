import { tick } from 'svelte';
import { test } from '../../test';

const html = '<output>updated / updated</output><output>10</output>';

export default test({
	ssrHtml: html,
	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, html);
	}
});
