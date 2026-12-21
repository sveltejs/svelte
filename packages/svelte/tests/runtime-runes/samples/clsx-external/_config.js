import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [p] = target.querySelectorAll('p');
		const [span] = target.querySelectorAll('span');
		button.classList.add('external');
		p.classList.add('external', 'active');
		span.classList.add('external');

		button.click();
		await tick();
		assert.equal(button.className, 'item active external');
		assert.equal(p.className, 'active external');
		assert.equal(span.className, 'active external');

		button.click();
		await tick();
		assert.equal(button.className, 'item external');
		assert.equal(p.className, 'external');
		assert.equal(span.className, 'external');

		button.classList.remove('external');
		button.click();
		await tick();
		assert.equal(button.className, 'item active');
	}
});
