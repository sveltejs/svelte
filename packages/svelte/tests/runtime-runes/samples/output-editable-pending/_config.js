import { settled } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	skip_no_async: true,
	async test({ assert, target, hydrate }) {
		const [editable, regular] = target.querySelectorAll('output');
		// jsdom doesn't implement isContentEditable.
		Object.defineProperty(editable, 'isContentEditable', { value: true });

		hydrate();
		editable.textContent = 'edited';
		await settled();

		assert.equal(regular.value, 'ready');
		assert.equal(editable.value, 'edited');
	}
});
