import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [update, navigate, invalidate] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '<p>page A: a</p>');

		// A dirty component selector does not necessarily replace the component.
		update.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>page A: updated</p>');

		navigate.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>page B: b</p>');
		assert.deepEqual(logs, []);

		navigate.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>page A: a</p>');

		// A persistent error must still reach the boundary during the regular render.
		invalidate.click();
		await tick();
		assert.htmlEqual(
			output.innerHTML,
			"<p>boundary failed: Cannot read properties of undefined (reading 'id')</p>"
		);
		assert.deepEqual(logs, ['boundary error']);
	}
});
