import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [run] = target.querySelectorAll('button');
		run.click();
		await tick();

		// Reading an override is enough to retry once, even if it didn't cause the throw.
		assert.deepEqual(logs, [
			'x false',
			'42 false',
			'undefined false',
			'x true',
			'42 true',
			'undefined true',
			'x',
			42,
			undefined
		]);
		assert.deepEqual(
			Array.from(target.querySelectorAll('output'), (node) => node.textContent),
			['x', '42', 'undefined']
		);
	}
});
