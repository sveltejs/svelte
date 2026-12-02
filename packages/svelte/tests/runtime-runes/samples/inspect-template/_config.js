import { flushSync } from 'svelte';
import { normalise_inspect_logs } from '../../../helpers.js';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},

	html: '<button>Increment</button><span></span><output>0</output>',
	ssrHtml: '<button>Increment</button><span></span><output>0</output>',

	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.deepEqual(logs, ['scoped', 'init', 0, 0]);
		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, '1');
		assert.deepEqual(normalise_inspect_logs(logs), [
			'scoped',
			'init',
			0,
			0,
			1,
			'at HTMLButtonElement.click',
			'scoped',
			'update',
			1
		]);
	},

	test_ssr({ assert, logs }) {
		assert.deepEqual(logs, ['$inspect(', 0, ')', 'scoped', 'init', 0]);
	}
});
