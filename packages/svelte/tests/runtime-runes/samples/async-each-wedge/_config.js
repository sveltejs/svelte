import { settled, tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [show_a, show_b, show_cd, show_c, resolve_a, resolve_b, resolve_c, resolve_d] =
			target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// Drop D while keeping C, before any of the rows have resolved.
		for (const button of [show_a, show_b, show_cd, show_c]) {
			button.click();
			await tick();
		}

		// Committing A destroys D, which no pending update still needs.
		resolve_a.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>A</p>');

		// C finishes before B. When their batches merge, D must not block the update.
		resolve_c.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>C</p>');

		resolve_b.click();
		resolve_d.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>C</p>');

		show_b.click();
		await settled();
		assert.htmlEqual(output.innerHTML, '<p>B</p>');
	}
});
