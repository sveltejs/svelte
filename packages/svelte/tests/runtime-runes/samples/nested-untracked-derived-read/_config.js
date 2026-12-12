import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [btn_a, btn_b, btn_c, btn_trigger_block, btn_hide_block] =
			target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '<p>0</p><p>0</p><p>visible</p>');

		// Untracked nested derived read during effect initialization (`new_deps` path)
		flushSync(() => btn_b.click());
		assert.htmlEqual(output.innerHTML, '<p>1</p><p>0</p><p>visible</p>');

		// Untracked nested derived read during effect re-run (`skipped_deps` path)
		flushSync(() => btn_a.click());
		assert.htmlEqual(output.innerHTML, '<p>3</p><p>0</p><p>visible</p>');

		flushSync(() => btn_b.click());
		assert.htmlEqual(output.innerHTML, '<p>4</p><p>0</p><p>visible</p>');

		// Throwing nested derived read caught in effect (`finally` refresh path)
		flushSync(() => btn_c.click());
		assert.htmlEqual(output.innerHTML, '<p>4</p><p>1</p><p>visible</p>');

		// Duplicate dependency in a block effect followed by eager rerun must not unsubscribe
		flushSync(() => btn_trigger_block.click());
		assert.htmlEqual(output.innerHTML, '<p>4</p><p>1</p><p>visible</p>');

		flushSync(() => btn_hide_block.click());
		assert.htmlEqual(output.innerHTML, '<p>4</p><p>1</p><p>hidden</p>');
	}
});
