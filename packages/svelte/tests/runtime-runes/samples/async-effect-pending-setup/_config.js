import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [show, increment, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		show.click();
		await tick();
		assert.deepEqual(logs, [-1]);
		assert.htmlEqual(output.innerHTML, '1');

		resolve.click();
		await tick();
		assert.deepEqual(logs, [-1, 0]);
		assert.htmlEqual(output.innerHTML, '1');

		// Replace the async derived before the child has finished initialization.
		increment.click();
		await tick();
		assert.deepEqual(logs, [-1, 0, 1]);
		assert.htmlEqual(output.innerHTML, '1');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0');
		const [title] = target.querySelectorAll('p');
		assert.htmlEqual(title.innerHTML, '1');

		increment.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0');
		assert.htmlEqual(title.innerHTML, '2');
	}
});
