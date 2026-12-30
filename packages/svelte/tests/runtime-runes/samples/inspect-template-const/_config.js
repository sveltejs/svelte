import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: { dev: true },

	html: '<button>Increment</button><output>0 0</output>',

	test({ assert, target, logs }) {
		assert.deepEqual(logs, ['init', 0, 0]);
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, '1 2');
		assert.deepEqual(logs, ['init', 0, 0, 'update', 1, 2]);
	},

	test_ssr({ assert, logs }) {
		assert.deepEqual(logs, ['init', 0, 0]);
	}
});
