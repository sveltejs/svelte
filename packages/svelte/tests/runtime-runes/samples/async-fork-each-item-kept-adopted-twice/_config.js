import { tick } from 'svelte';
import { test } from '../../test';

// A fork creates item 2 (`label = 'A'`), and a real batch commits a list without it, which keeps it for the fork.
// A pending update (`c = true`, which awaits `gate()`) adopts the item, and so does another one that never
// commits (`d = true; label = 'D'`). Then a real batch reorders the list again. When the first pending update
// commits, the item shows that update's `label`, not the fork's — also once the fork is discarded
export default test({
	mode: ['client'],
	async test({ assert, target }) {
		const [fork, reorder, adopt, adopt_with_label, reorder_again, resolve, discard] =
			target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		fork.click();
		await tick();
		reorder.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1real</p><p>0real</p>');

		adopt.click();
		await tick();
		adopt_with_label.click();
		await tick();
		reorder_again.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>0real</p><p>1real</p>');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>0real</p><p>1real</p><p>2real</p>');

		discard.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>0real</p><p>1real</p><p>2real</p>');
	}
});
