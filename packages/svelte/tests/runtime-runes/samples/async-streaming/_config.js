import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [send, append, resolve, last] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		send.click();
		await tick();
		append.click();
		await tick();
		append.click();
		await tick();
		assert.deepEqual(logs, ['a', 'aa', 'aaa']);
		assert.htmlEqual(output.innerHTML, '');

		// Each result commits with the matching input, even with newer work pending.
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>sent</p><p>a a</p>');
		append.click();
		await tick();
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>sent</p><p>aa aa</p>');

		// A slower result must not overwrite a newer one.
		last.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>sent</p><p>aaaa aaaa</p>');
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>sent</p><p>aaaa aaaa</p>');
		assert.deepEqual(logs, ['a', 'aa', 'aaa', 'aaaa']);
	}
});
