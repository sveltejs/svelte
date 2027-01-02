import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		const rerun = /** @type {HTMLButtonElement} */ (target.querySelector('#rerun'));
		const inc = /** @type {HTMLButtonElement} */ (target.querySelector('#inc'));

		assert.htmlEqual(output.innerHTML, '<p>0:0</p>');

		// Re-run the block effect; the nested $effect.root must be detached, not destroyed
		flushSync(() => rerun.click());
		flushSync(() => inc.click());

		assert.htmlEqual(output.innerHTML, '<p>2:0,1</p>');
	}
});
