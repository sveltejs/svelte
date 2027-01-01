import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [edit, done] = target.querySelectorAll('button');

		// switches to B, which nothing reads yet
		flushSync(() => edit.click());

		// the template reads B before the cleanup, but the store didn't change in this update
		flushSync(() => done.click());
		assert.deepEqual(logs, ['save', 'B']);
		assert.htmlEqual(target.querySelector('p')?.innerHTML ?? '', 'B');
	}
});
