import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, errors }) {
		await tick();

		const [set_null, set_empty, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, 'x');

		// the outgoing branch stays on screen while the {:else} branch is pending
		set_null.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'x');

		// a second update to the same source must not re-run the outgoing branch
		set_empty.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'x');

		resolve.click();
		await tick();
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'done');

		assert.deepEqual(errors, []);
	}
});
