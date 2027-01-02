import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [nextRow, showBC, dropB] = target.querySelectorAll('button');

		// Replacing the keyed row at index 0 starts a fresh history for row 2 even though
		// row 1 had already rendered and checked 'a'.
		flushSync(() => nextRow.click());
		const [b] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		flushSync(() => b.click());
		assert.htmlEqual(output.innerHTML, 'a,b');

		// Within the continuing row 2, removing an already-rendered checked checkbox ('b')
		// still drops it on the next change while preserving still-unrendered 'a'.
		flushSync(() => showBC.click());
		flushSync(() => dropB.click());
		const [c] = target.querySelectorAll('input');
		flushSync(() => c.click());
		assert.htmlEqual(output.innerHTML, 'a,c');
	}
});
