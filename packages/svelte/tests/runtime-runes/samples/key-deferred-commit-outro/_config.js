import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, raf }) {
		const [hide, show] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const [p] = output.querySelectorAll('p');
		raf.tick(100);

		// Don't replay the intro (item is null) or insert the new branch during the outro.
		flushSync(() => hide.click());
		assert.equal(output.textContent, 'old');

		// Reversing the outro must apply the change without another write to `changed`.
		flushSync(() => show.click());
		raf.tick(500);
		assert.equal(output.querySelector('p'), p);
		assert.equal(output.textContent, 'new');
	}
});
