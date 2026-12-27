import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, window }) {
		const [resolve, set] = target.querySelectorAll('button');
		resolve.click();
		await tick();

		const [div] = target.querySelectorAll('div');
		const [output] = target.querySelectorAll('output');

		set.click();
		await tick();
		div.scrollTop = 150;
		div.dispatchEvent(new window.Event('scroll'));
		await tick();

		// Committing an earlier batch must not undo the more recent scroll
		resolve.click();
		await tick();
		assert.equal(output.textContent, '137');
		assert.equal(div.scrollTop, 150);

		resolve.click();
		await tick();
		assert.equal(output.textContent, '150');
		assert.equal(div.scrollTop, 150);
	}
});
