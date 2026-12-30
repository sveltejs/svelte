import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await new Promise((r) => setTimeout(r, 20));
		await tick();

		const [run, resolve_inner] = target.querySelectorAll('button');
		run.click();
		await tick();
		await new Promise((r) => setTimeout(r, 30));
		await tick();

		assert.equal(target.querySelectorAll('[data-failed]').length, 0);
		assert.equal(target.querySelectorAll('output')[0]?.innerHTML, '1');

		resolve_inner.click();
		await new Promise((r) => setTimeout(r, 30));
		await tick();

		assert.equal(target.querySelectorAll('[data-failed]').length, 0);
		assert.deepEqual(logs, []);
		assert.htmlEqual(target.querySelectorAll('output')[0].innerHTML, '1');
		const [italic] = target.querySelectorAll('i');
		assert.htmlEqual(italic.innerHTML, 'inner ready');
	}
});
