import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	ssrHtml: '<output>42 42</output>',
	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, '<output>42 42</output>');
	}
});
