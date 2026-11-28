import { flushSync } from 'svelte';
import { test } from '../../test';

// an `$effect` that `flushSync()` comes across while the component is being initialised still runs once it is mounted
export default test({
	mode: ['client'],

	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.deepEqual(logs.splice(0), [0]);

		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, '1');
		assert.deepEqual(logs.splice(0), [1]);
	}
});
