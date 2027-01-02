import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: '<button>increment</button><output class="ab">0</output>',

	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, '1');
	}
});
