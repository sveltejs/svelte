import { tick } from 'svelte';
import { test } from '../../test';

const html = '<output>2</output><output>a</output>';

export default test({
	ssrHtml: html,
	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, html);
	}
});
