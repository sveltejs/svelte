import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: { dev: true },
	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [array, iterable] = target.querySelectorAll('output');

		flushSync(() => button.click());

		// Only the array's rendering should react to length, not either collection expression.
		assert.deepEqual([array.textContent, iterable.textContent], ['12', '3']);
	}
});
