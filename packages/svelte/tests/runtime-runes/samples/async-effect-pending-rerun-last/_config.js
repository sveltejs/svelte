import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		await tick();
		assert.equal(logs.at(-1), 0);
		logs.length = 0;
		const [show, next, a, b] = target.querySelectorAll('button');

		show.click();
		await tick();
		next.click();
		await tick();

		a.click();
		await tick();
		// Reading the already resolved locale adds no independent work.
		assert.deepEqual(logs, [1]);
		const [p] = target.querySelectorAll('p');
		assert.htmlEqual(p.innerHTML, 'a A');

		b.click();
		await tick();
		assert.deepEqual(logs, [1, 0]);
		assert.htmlEqual(p.innerHTML, 'a B');
	}
});
