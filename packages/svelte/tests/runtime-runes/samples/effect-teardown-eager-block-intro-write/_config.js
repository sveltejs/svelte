import { flushSync } from 'svelte';
import { test } from '../../test';

// Re-selecting a branch that is transitioning out resumes it when the batch commits, which calls `onintrostart`.
// Teardowns that run later in the same commit don't revert what the handler writes
export default test({
	mode: ['client'],

	test({ assert, target, logs }) {
		const [hide, increment] = target.querySelectorAll('button');

		flushSync(() => hide.click());
		flushSync(() => increment.click());

		assert.deepEqual(logs, ['intros=1 other=1']);
	}
});
