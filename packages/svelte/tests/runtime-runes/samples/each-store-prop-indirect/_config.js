import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	// Let the compiler detect a legacy parent and a runes child.
	compileOptions: { runes: undefined },
	test({ assert, target }) {
		const [increment, clear] = target.querySelectorAll('button');
		const counts = () => Array.from(target.querySelectorAll('output'), (node) => node.textContent);

		assert.deepEqual(counts(), ['0', '0', '0', '0', '0']);
		flushSync(() => increment.click());
		assert.deepEqual(counts(), ['1', '1', '1', '', '1']);

		// A local assignment wins until the parent sends another update.
		flushSync(() => clear.click());
		assert.deepEqual(counts(), ['1', '1', '', '', '1']);
		flushSync(() => increment.click());
		assert.deepEqual(counts(), ['2', '2', '2', '2', '2']);
	}
});
