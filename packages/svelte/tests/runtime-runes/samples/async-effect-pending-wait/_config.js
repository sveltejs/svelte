import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [show, a, b] = target.querySelectorAll('button');

		show.click();
		await tick();
		assert.deepEqual(logs, [0, 2]);

		b.click();
		await tick();
		// Only the outer request is outstanding.
		assert.deepEqual(logs, [0, 2, 1]);

		a.click();
		await tick();
		assert.deepEqual(logs, [0, 2, 1, 0]);
		const [p] = target.querySelectorAll('p');
		assert.htmlEqual(p.innerHTML, 'AB');
	}
});
