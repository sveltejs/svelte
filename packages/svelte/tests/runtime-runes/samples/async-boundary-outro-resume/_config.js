import { tick } from 'svelte';
import { test } from '../../test';
import { raf } from '../../../animation-helpers';

export default test({
	async test({ assert, target }) {
		await tick();

		const [hide, show, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '<div><p>pending</p></div>');

		// Start outro on ancestor, then resolve the boundary's promise mid-outro
		hide.click();
		await tick();
		raf.tick(50);

		resolve.click();
		await tick();
		await tick();

		// Reverse the outro before it completes — the boundary should reveal immediately
		show.click();
		await tick();

		assert.equal(output.querySelector('p')?.textContent, 'ready');

		raf.tick(100);
		await tick();

		assert.htmlEqual(output.innerHTML, '<div style=""><p>ready</p></div>');
	}
});
