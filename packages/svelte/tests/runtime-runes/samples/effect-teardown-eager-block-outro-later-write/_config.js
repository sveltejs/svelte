import { flushSync } from 'svelte';
import { test } from '../../test';

// Like `effect-teardown-eager-block-earlier-write`, but the branch transitions out, so its teardown
// runs after the flush. `later` is written after the outro starts, by an effect that runs once
// the branch is detached, so the teardown doesn't revert it. It doesn't revert the earlier write to `other` either
export default test({
	html: '<button>increment</button><div><p>child</p></div>',

	test({ assert, raf, target, logs }) {
		flushSync(() => target.querySelector('button')?.click());
		raf.tick(150);
		flushSync();

		assert.htmlEqual(target.innerHTML, '<button>increment</button>');
		assert.deepEqual(logs, ['setup', 'teardown: other=1, later=1']);
	}
});
