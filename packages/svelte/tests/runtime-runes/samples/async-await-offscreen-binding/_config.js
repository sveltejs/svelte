import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	compileOptions: { experimental: { async: true } },
	async test({ assert, target }) {
		const [gate, close, second, bump] = target.querySelectorAll('button');

		gate.click();
		await tick();

		// writes the state read by a binding inside the offscreen `then` branch,
		// so this batch marks a path that its traversal can never visit
		close.click();
		await tick();

		second.click();
		await tick();

		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, 'second / false / 0');

		// the markers left behind used to cover every later effect below the branch too,
		// so writes from outside it never reached the DOM again
		bump.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'second / false / 1');
	}
});
