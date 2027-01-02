import { settled, tick } from 'svelte';
import { test } from '../../test';

export default test({
	skip_no_async: true,
	async test({ assert, target }) {
		const [increment] = target.querySelectorAll('button');
		const counts = () => Array.from(target.querySelectorAll('b'), (b) => b.textContent);

		await tick();
		await tick();
		await settled();
		assert.deepEqual(counts(), ['0', '0', '0', '0']);

		increment.click();
		await settled();
		assert.deepEqual(counts(), ['1', '1', '1', '1']);
	}
});
