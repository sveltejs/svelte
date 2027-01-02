import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [show, a, b] = target.querySelectorAll('button');

		show.click();
		await tick();
		assert.deepEqual(logs, [0, 1]);

		a.click();
		await tick();
		// The synchronous declaration bridges the two loads without reporting completion.
		assert.deepEqual(logs, [0, 1]);

		b.click();
		await tick();
		assert.deepEqual(logs, [0, 1, 0]);
		const [p] = target.querySelectorAll('p');
		assert.htmlEqual(p.innerHTML, 'aB');
	}
});
