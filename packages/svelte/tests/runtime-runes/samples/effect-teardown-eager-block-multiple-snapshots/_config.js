import { flushSync } from 'svelte';
import { test } from '../../test';

// Like `effect-teardown-eager-block-overwritten-write`, but effects deselect two branches, with several
// writes to `other` in between, and none to `last`. Each teardown sees the last write to both before its
// own branch was deselected
export default test({
	html: '<button>increment</button><p>first</p><p>second</p>',

	test({ assert, target, logs }) {
		flushSync(() => target.querySelector('button')?.click());

		assert.htmlEqual(target.innerHTML, '<button>increment</button>');
		assert.deepEqual(logs, ['first: other=1, last=1', 'second: other=3, last=1']);
	}
});
