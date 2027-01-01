import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},

	test({ assert, target, logs }) {
		const [append, empty, add, remove, set_delete, set_clear] = target.querySelectorAll('button');
		logs.length = 0;

		for (const [button, expected] of /** @type {Array<[HTMLButtonElement, any[]]>} */ ([
			[append, ['array', 2, 2]],
			[empty, ['array', 0, undefined]],
			[add, ['object', 2, 2]],
			[remove, ['object', 1, undefined]],
			[set_delete, ['set', 1, false]],
			[set_clear, ['set', 0, false]]
		])) {
			flushSync(() => button.click());
			assert.deepEqual(logs, expected);
			logs.length = 0;
		}
	}
});
