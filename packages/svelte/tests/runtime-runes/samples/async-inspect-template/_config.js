import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},
	mode: ['client', 'hydrate', 'async-server'],

	async test({ assert, target, logs }) {
		await tick();

		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '42');
		assert.deepEqual(logs, ['init', 42]);
	},

	test_ssr({ assert, logs }) {
		assert.deepEqual(logs, ['init', 42]);
	}
});
