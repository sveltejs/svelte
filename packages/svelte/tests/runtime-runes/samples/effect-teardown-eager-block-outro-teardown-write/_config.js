import { flushSync } from 'svelte';
import { test } from '../../test';

// While the eager run mounts `Closer`, the outro of `Box` ends, and its teardown writes `x` after the eager run
// started. The teardown that the eager run causes afterwards sees `x` as it was when the run started
export default test({
	mode: ['client'],
	// `flushSync` does nothing during a component's initialisation in async mode
	skip_async: true,

	test({ assert, target, logs }) {
		const [go] = target.querySelectorAll('button');

		flushSync(() => go.click());

		assert.deepEqual(logs, ['box wrote', 'toast second x=1', 'toast first x=0']);
	}
});
