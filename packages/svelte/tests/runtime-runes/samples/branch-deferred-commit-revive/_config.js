import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf }) {
		const [hide, revive] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const original = output.querySelector('div');
		/** @param {number} n */
		const content = (n) => `<div><p>${n}</p><span>${n % 2 ? 'odd' : 'even'}</span></div>`;

		assert.htmlEqual(output.innerHTML, content(0));
		hide.click();
		await tick();
		assert.htmlEqual(output.innerHTML, content(0));

		// No key/condition changes: the discarded work must be prepared again on revival.
		revive.click();
		await tick();
		assert.equal(output.querySelector('div'), original);
		assert.htmlEqual(output.innerHTML, content(1));

		hide.click();
		await tick();
		assert.htmlEqual(output.innerHTML, content(1));
		raf.tick(150);
		assert.htmlEqual(output.innerHTML, '');

		revive.click();
		await tick();
		assert.notEqual(output.querySelector('div'), original);
		assert.htmlEqual(output.innerHTML, content(2));
	}
});
