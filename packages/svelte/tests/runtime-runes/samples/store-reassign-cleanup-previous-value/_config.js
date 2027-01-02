import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [
			restore,
			switch_and_restore,
			disconnect_and_restore,
			restore_in_cleanup,
			update_a,
			switch_to_b,
			switch_in_cleanup
		] = target.querySelectorAll('button');
		const p = target.querySelector('p');

		flushSync(() => restore.click());
		assert.deepEqual(logs.splice(0), ['cleanup', 'A']);

		// the cleanup sees B, not A as it was before the update
		flushSync(() => switch_and_restore.click());
		assert.deepEqual(logs.splice(0), ['cleanup', 'B']);
		assert.equal(p?.textContent, 'A1');

		flushSync(() => disconnect_and_restore.click());
		assert.deepEqual(logs.splice(0), ['cleanup', undefined]);
		assert.equal(p?.textContent, 'A2');

		// the cleanup assigns A back, and still sees it as it was before the update
		flushSync(() => restore_in_cleanup.click());
		flushSync(() => update_a.click());
		assert.deepEqual(logs.splice(0), ['restored', 'A2', 'cleanup', 'A2']);
		assert.equal(p?.textContent, 'A3');

		// B was in use before A, but the value from before the update is not its value
		flushSync(() => switch_to_b.click());
		flushSync(() => switch_in_cleanup.click());
		logs.length = 0;
		flushSync(() => update_a.click());
		assert.equal(logs.join(), 'switched,B,cleanup,B');
		assert.equal(p?.textContent, 'B');
	}
});
