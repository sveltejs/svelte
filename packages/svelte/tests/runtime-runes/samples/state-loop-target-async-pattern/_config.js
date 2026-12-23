import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate', 'async-server'],
	skip_no_async: true,

	ssrHtml: '<p>2</p>',

	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, '<p>2</p>');
	}
});
