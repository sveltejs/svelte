import { tick } from 'svelte';
import { test } from '../../test';

// A fork creates item 2 offscreen with `label = 'fork'`. An unrelated commit (`reorder`) reconciles
// the each block without item 2; it must not pause the offscreen item, otherwise adopting it in the
// real view (`add 2`) fails to revalidate it and mounts the fork's `<p>2fork</p>`.
export default test({
	mode: ['client'],
	async test({ assert, target }) {
		const [fork_btn, reorder, add_2, discard] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '<p>0real</p><p>1real</p>');

		fork_btn.click();
		await tick();

		reorder.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1real</p><p>0real</p>');

		add_2.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1real</p><p>0real</p><p>2real</p>');

		discard.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1real</p><p>0real</p><p>2real</p>');
	}
});
