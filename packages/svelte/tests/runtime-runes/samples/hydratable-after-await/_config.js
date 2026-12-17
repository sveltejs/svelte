import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	skip_no_async: true,
	mode: ['hydrate'],
	server_props: { environment: 'server' },
	props: { environment: 'browser' },

	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		assert.htmlEqual(output.innerHTML, 'server server');

		button.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'server browser');
	}
});
