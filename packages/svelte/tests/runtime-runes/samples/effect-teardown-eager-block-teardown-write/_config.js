import { flushSync } from 'svelte';
import { test } from '../../test';

// Like `effect-teardown-eager-block-earlier-write`, but with two branches that the eager runs
// deselect. The first teardown sees the earlier write of `other`, then writes it itself. That
// write stays visible in the second teardown, which mustn't see the earlier write instead
export default test({
	html: '<button>increment</button><p>first</p><p>second</p>',

	test({ assert, target, logs }) {
		flushSync(() => target.querySelector('button')?.click());

		assert.htmlEqual(target.innerHTML, '<button>increment</button>');
		assert.deepEqual(logs, ['first teardown: other=1', 'second teardown: other=5']);
	}
});
