import { flushSync } from 'svelte';
import { test } from '../../test';

// The block that a later effect turns off again doesn't run in between, so its child is never created
export default test({
	test({ assert, target, logs }) {
		flushSync(() => target.querySelector('button')?.click());

		assert.htmlEqual(target.innerHTML, '<button>go</button>');
		assert.deepEqual(logs, ['writer teardown: double=0']);
	}
});
