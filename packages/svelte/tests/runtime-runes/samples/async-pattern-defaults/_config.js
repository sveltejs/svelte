import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	ssrHtml: '<output>1</output><output>2</output>',

	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, '<output>1</output><output>2</output>');
	}
});
