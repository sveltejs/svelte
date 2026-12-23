import { flushSync } from 'svelte';
import { test } from '../../test';

// Like `effect-teardown-eager-block-earlier-write`, but an effect after the one that deselects the branch
// overwrites the earlier write. The teardown sees the write from when the block re-ran, not the later one
export default test({
	html: '<button>increment</button><p>child</p>',

	test({ assert, target, logs }) {
		flushSync(() => target.querySelector('button')?.click());

		assert.htmlEqual(target.innerHTML, '<button>increment</button>');
		assert.deepEqual(logs, ['teardown: other=1']);
	}
});
