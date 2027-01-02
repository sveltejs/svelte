import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],

	async test({ assert, target, raf }) {
		const [throw_btn, ok_btn, mixed_btn] = target.querySelectorAll('button');
		const [host] = target.querySelectorAll('div');
		const [output] = target.querySelectorAll('output');

		flushSync(() => throw_btn.click());
		await tick();
		assert.equal(output.textContent, 'throw rejected: out failed ');
		assert.htmlEqual(host.innerHTML, '');

		flushSync(() => ok_btn.click());
		await tick();
		assert.equal(output.textContent, 'ok resolved ');
		assert.htmlEqual(host.innerHTML, '');

		flushSync(() => mixed_btn.click());
		await tick();
		assert.equal(output.textContent?.startsWith('mixed rejected: out failed'), true);

		raf.tick(20);
		await tick();
		assert.htmlEqual(host.innerHTML, '');
	}
});
