import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `<button>increment</button><output>1 1 1 2 2 10</output>`,

	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		button.click();
		flushSync();
		assert.htmlEqual(output.innerHTML, '1 1 2 4 2 10');
	}
});
