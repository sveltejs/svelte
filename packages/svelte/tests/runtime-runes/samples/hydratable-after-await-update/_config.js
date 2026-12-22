import { tick } from 'svelte';
import { create_deferred } from '../../../helpers';
import { test } from '../../test';

const gate = create_deferred();

export default test({
	skip_no_async: true,
	mode: ['hydrate'],
	server_props: { environment: 'server', gate: Promise.resolve('a') },
	props: { environment: 'browser', gate: gate.promise },

	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		button.click();
		await tick();
		gate.resolve('a');
		await tick();

		assert.htmlEqual(output.innerHTML, 'browser server');
	}
});
