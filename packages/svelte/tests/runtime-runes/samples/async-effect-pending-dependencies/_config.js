import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [show, a, b, c] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		show.click();
		await tick();
		// Only the two independent requests have started.
		assert.htmlEqual(output.innerHTML, '2');

		a.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1');

		b.click();
		await tick();
		// The declaration is now waiting on its own promise.
		assert.htmlEqual(output.innerHTML, '1');

		c.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>ABC</p> 0');
	}
});
