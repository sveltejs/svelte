import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: { dev: true },
	test({ assert, target }) {
		const [input] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		flushSync(() => input.click());
		assert.htmlEqual(output.innerHTML, '[[0,10]]');
		assert.equal(input.checked, true);
	}
});
