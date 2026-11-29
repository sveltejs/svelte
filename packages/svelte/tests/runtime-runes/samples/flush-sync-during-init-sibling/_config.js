import { flushSync } from 'svelte';
import { test } from '../../test';

// a component calling `flushSync()` while it is being initialised doesn't break the components mounted before it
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
