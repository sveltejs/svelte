import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: '<button>21 42</button>',

	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		button.click();
		flushSync();
		assert.equal(button.textContent, '22 44');
	}
});
