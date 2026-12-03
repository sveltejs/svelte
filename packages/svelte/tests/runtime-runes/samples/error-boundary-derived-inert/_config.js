import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, warnings }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '<p>1</p>');

		button.click();
		flushSync();

		assert.htmlEqual(output.innerHTML, '<p>boom</p>');
		assert.deepEqual(warnings, []);
	}
});
