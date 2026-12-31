import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [run] = target.querySelectorAll('button');
		run.click();
		await tick();

		// Only the last three boundaries should recover. Neither the child nor the
		// parent throwing an unrelated error should inherit the other's read.
		assert.deepEqual(logs, ['parent false', 'child false', 'nested', 'child', 'parent', 'nested']);
		assert.deepEqual(
			Array.from(target.querySelectorAll('output'), (node) => node.textContent),
			['child', 'parent', 'ok', 'ok', 'ok']
		);
	}
});
