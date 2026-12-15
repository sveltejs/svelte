import { tick } from 'svelte';
import { test } from '../../test';

const html = `
	<div style="color: red;"></div>
	<div style="color: red;"></div>
	<div style="position: relative;"></div>
	<div style="position: relative;"></div>
`;

export default test({
	ssrHtml: html,

	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, html);
	}
});
