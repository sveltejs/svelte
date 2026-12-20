import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: '<button>0</button>',

	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());
		assert.htmlEqual(button.innerHTML, '1');
	}
});
