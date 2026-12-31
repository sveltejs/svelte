import { tick } from 'svelte';
import { test } from '../../test';

const html = '<output>b</output><output>c</output><output>bd</output>';

export default test({
	ssrHtml: html,
	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, html);
	}
});
