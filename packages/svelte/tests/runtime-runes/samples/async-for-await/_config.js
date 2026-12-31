import { tick } from 'svelte';
import { test } from '../../test';

const html = '<output>1:ok 2:ok ok ok:ok end:ok closed ok rejected:ok 4</output>';

export default test({
	ssrHtml: html,
	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, html);
	}
});
