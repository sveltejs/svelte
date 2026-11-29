import { flushSync } from 'svelte';
import { test } from '../../test';

// `flushSync()` while a component is being initialised runs the pending `$effect.pre`, and later updates still work
export default test({
	mode: ['client'],

	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '1 2');

		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, '2 4');
	}
});
