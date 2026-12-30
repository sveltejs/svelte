import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [toggle, first, replace, ...rest] = target.querySelectorAll('button');
		const drafts = () => Array.from(target.querySelectorAll('output'), (o) => o.textContent);

		flushSync(() => {
			for (const button of [first, ...rest]) button.click();
		});
		assert.deepEqual(drafts(), ['draft', 'draft', 'draft', 'draft']);

		// The store only selects rows. A theme change must not reset the editors.
		flushSync(() => toggle.click());
		assert.deepEqual(drafts(), ['draft', 'draft', 'draft', 'draft']);

		flushSync(() => replace.click());
		assert.deepEqual(drafts(), ['draft', 'local', 'draft', 'draft']);
	}
});
