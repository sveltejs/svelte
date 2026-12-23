import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},

	test({ assert, target }) {
		const [add, replace] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => add.click());
		assert.htmlEqual(output.innerHTML, 'a,b');

		flushSync(() => replace.click());
		assert.htmlEqual(output.innerHTML, 'c c');
	}
});
