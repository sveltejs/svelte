import { tick } from 'svelte';
import { test } from '../../test';

// A pending batch in which an `{#await}` block selected a branch for a cached value must not show
// that branch when it commits, if the block's input was replaced by a promise since
export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [a, id, respond, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const [p] = target.querySelectorAll('p');
		assert.htmlEqual(output.innerHTML, 'data-0 0');

		// pending
		a.click();
		await tick();

		// these write `b`, too, so the pending batch takes them over
		id.click();
		await tick();
		id.click();
		await tick();

		respond.click();
		await tick();
		resolve.click();
		await tick();
		assert.htmlEqual(p.innerHTML, '1 3');
		assert.htmlEqual(output.innerHTML, 'data-2 3');

		// the same, but the request is still in flight when the pending batch commits
		a.click();
		await tick();
		id.click();
		await tick();
		id.click();
		await tick();

		resolve.click();
		await tick();
		assert.htmlEqual(p.innerHTML, '2 6');
		assert.htmlEqual(output.innerHTML, 'loading 6');

		respond.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'error-4 6');

		// each request is only made once
		assert.equal(logs.filter((v) => v === 2).length, 1);
		assert.equal(logs.filter((v) => v === 4).length, 1);
	}
});
