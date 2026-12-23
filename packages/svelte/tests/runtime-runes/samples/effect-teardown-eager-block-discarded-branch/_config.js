import { flushSync } from 'svelte';
import { test } from '../../test';

// Like `effect-teardown-eager-block-earlier-write`, but the branch is created during the flush, and discarded
// without ever being onscreen because an ancestor is deselected. Its teardown sees the earlier write, not the
// one that an effect makes afterwards
export default test({
	html: '<button>increment</button><p>outer</p>',

	test({ assert, target, logs }) {
		flushSync(() => target.querySelector('button')?.click());

		assert.htmlEqual(target.innerHTML, '<button>increment</button>');
		assert.deepEqual(logs, ['setup', 'teardown: other=1']);
	}
});
