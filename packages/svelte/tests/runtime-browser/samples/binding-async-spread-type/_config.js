import { settled } from 'svelte';
import { test, ok } from '../../assert';

export default test({
	mode: ['client'],
	compileOptions: { experimental: { async: true } },

	async test({ assert, target, waitUntil }) {
		await waitUntil(() => target.querySelector('form'));

		const form = target.querySelector('form');
		const [upload, box] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');
		ok(form);
		assert.equal(upload?.files?.[0]?.name, 'hello.txt');
		const file = new FormData(form).get('upload');
		ok(file instanceof File);
		assert.equal(file.name, 'hello.txt');
		assert.equal(box?.checked, true);
		assert.equal(output?.textContent, 'true');

		box?.click();
		await settled();
		assert.equal(output?.textContent, 'false');
	}
});
