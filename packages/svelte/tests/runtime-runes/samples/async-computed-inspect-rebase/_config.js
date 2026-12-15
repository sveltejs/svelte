import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	compileOptions: { dev: true },
	async test({ assert, target, logs }) {
		await tick();
		const [a, b, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		a.click();
		await tick();
		assert.deepEqual(logs, [0, 1]);

		// B commits first. A's computation of d didn't read b, so it won't run again.
		// Restoring A's result must itself notify $inspect.
		b.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0/10/10');
		assert.deepEqual(logs, [0, 1, 10, 1]);

		// A skips this branch when it rebases, but it's still visible. Its ordinary
		// read sees B's committed value and its eager read sees A's restored result.
		const [, eager] = target.querySelectorAll('output');
		assert.htmlEqual(eager.innerHTML, '10/1');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1/10/1');
		assert.deepEqual(logs, [0, 1, 10, 1]);
	}
});
