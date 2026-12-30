import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await new Promise((r) => setTimeout(r, 20));
		await tick();

		const [run, overlap, resolve_a2, resolve_retry, finish_overlap] =
			target.querySelectorAll('button');

		run.click();
		await tick();
		await new Promise((r) => setTimeout(r, 30));
		await tick();

		assert.equal(target.querySelectorAll('[data-failed]').length, 0);

		overlap.click();
		await tick();
		await new Promise((r) => setTimeout(r, 20));
		await tick();

		resolve_a2.click();
		await tick();
		await new Promise((r) => setTimeout(r, 20));
		await tick();

		resolve_retry.click();
		await tick();
		await new Promise((r) => setTimeout(r, 30));
		await tick();

		assert.equal(target.querySelectorAll('[data-failed]').length, 0);
		assert.deepEqual(logs, []);
		assert.htmlEqual(target.querySelector('[data-data]')?.innerHTML ?? '', '1');
		assert.htmlEqual(target.querySelector('[data-id]')?.innerHTML ?? '', '1');
		assert.htmlEqual(target.querySelector('[data-a]')?.innerHTML ?? '', 'a1');
		assert.htmlEqual(target.querySelector('[data-b]')?.innerHTML ?? '', 'b1');

		finish_overlap.click();
		await tick();
		await new Promise((r) => setTimeout(r, 30));
		await tick();

		assert.equal(target.querySelectorAll('[data-failed]').length, 0);
		assert.deepEqual(logs, []);
		assert.htmlEqual(target.querySelector('[data-data]')?.innerHTML ?? '', '1');
		assert.htmlEqual(target.querySelector('[data-id]')?.innerHTML ?? '', '2');
		assert.htmlEqual(target.querySelector('[data-a]')?.innerHTML ?? '', 'a2');
		assert.htmlEqual(target.querySelector('[data-b]')?.innerHTML ?? '', 'b2');
	}
});
