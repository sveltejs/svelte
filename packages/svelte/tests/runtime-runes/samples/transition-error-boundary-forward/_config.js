import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [hide_onerror, hide_failed] = target.querySelectorAll('button');
		const [onerror, failed, errors] = target.querySelectorAll('output');

		async function settle() {
			for (let i = 0; i < 5; i++) await Promise.resolve();
			flushSync();
		}

		// the inner boundary passes the error on to its parent, which is also inside the
		// leaving branch, so the branch must wait until the parent has handled it too
		flushSync(() => hide_onerror.click());
		await settle();
		assert.htmlEqual(onerror.innerHTML, '');
		assert.htmlEqual(errors.innerHTML, 'rethrown: out failed');

		flushSync(() => hide_failed.click());
		await settle();
		assert.htmlEqual(failed.innerHTML, '');
		assert.htmlEqual(errors.innerHTML, 'rethrown: out failed, rethrown: out failed');
	}
});
