import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await new Promise((r) => setTimeout(r, 20));
		await tick();

		const [run_first, run_second] = target.querySelectorAll('button');

		run_first.click();
		await tick();
		await new Promise((r) => setTimeout(r, 20));
		await tick();

		assert.equal(target.querySelectorAll('[data-failed]').length, 0);
		assert.equal(target.querySelectorAll('output')[0].innerHTML, '1');

		run_second.click();
		await tick();
		await new Promise((r) => setTimeout(r, 20));
		await tick();

		assert.equal(target.querySelectorAll('[data-failed]').length, 0);
		assert.equal(target.querySelectorAll('output').length, 2);
		assert.equal(target.querySelectorAll('output')[0].innerHTML, '1');
		assert.equal(target.querySelectorAll('output[data-second]')[0].innerHTML, '2');
		assert.deepEqual(logs, []);
	}
});
