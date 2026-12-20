import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},

	mode: ['client'],

	test({ assert, target, warnings }) {
		const [button] = target.querySelectorAll('button');

		flushSync(() => button.click());
		assert.htmlEqual(button.innerHTML, '2');
		assert.deepEqual(warnings, []);
	}
});
