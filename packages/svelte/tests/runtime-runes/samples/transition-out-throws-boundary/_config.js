import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		const [fail, reset, resolve] = target.querySelectorAll('button');

		await tick();
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'pending'),
			true
		);

		flushSync(() => fail.click());
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'failed'),
			true
		);

		assert.throws(() => {
			flushSync(() => reset.click());
		}, /out failed/);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'ok'),
			true
		);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'failed'),
			false
		);

		flushSync(() => resolve.click());
		await Promise.resolve();
		await Promise.resolve();
		assert.throws(() => {
			flushSync();
		}, /out failed/);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'done'),
			true
		);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'pending'),
			false
		);

		flushSync(() => fail.click());
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'failed'),
			true
		);
	}
});
