import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [increment] = target.querySelectorAll('button');
		const counts = () => Array.from(target.querySelectorAll('b'), (b) => b.textContent);

		assert.deepEqual(counts(), ['0', '0', '0', '0']);
		flushSync(() => increment.click());
		assert.deepEqual(counts(), ['1', '1', '1', '1']);
	}
});
