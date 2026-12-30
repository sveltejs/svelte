import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [increment] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '<span>0</span> <b>0</b>');
		flushSync(() => increment.click());
		assert.htmlEqual(output.innerHTML, '<span>1</span> <b>1</b>');
	}
});
