import { tick } from 'svelte';
import { test } from '../../test';
import { raf } from '../../../animation-helpers';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [hide, show, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '<div><p>pending</p></div>');
		assert.deepEqual(logs, []);

		hide.click();
		await tick();
		raf.tick(50);

		resolve.click();
		await tick();
		await tick();
		assert.deepEqual(logs, []);

		// Resuming must render the resolved text before running the deferred user effect.
		show.click();
		await tick();
		assert.equal(output.querySelector('p')?.textContent, 'ready');
		assert.deepEqual(logs, ['ready']);

		raf.tick(100);
		await tick();
		assert.htmlEqual(output.innerHTML, '<div style=""><p>ready</p></div>');
		assert.deepEqual(logs, ['ready']);
	}
});
