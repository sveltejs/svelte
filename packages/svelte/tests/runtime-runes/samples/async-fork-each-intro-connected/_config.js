import { tick } from 'svelte';
import { test } from '../../test';

// Restore one item before an existing sibling and one at the end. Both intros
// must be able to measure the element in the document.
export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [fork, hide, commit] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		fork.click();
		await tick();
		hide.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>2</p>');
		assert.deepEqual(logs, []);

		commit.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1</p><p>2</p><p>3</p>');
		assert.deepEqual(logs, ['1: true', '3: true']);
	}
});
