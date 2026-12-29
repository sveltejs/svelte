import { tick } from 'svelte';
import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		const [image] = target.querySelectorAll('img');
		const [output] = target.querySelectorAll('output');
		const [button] = target.querySelectorAll('button');
		const src =
			'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>';

		const loaded = new Promise((resolve) =>
			image.addEventListener('load', resolve, { once: true })
		);
		image.src = src;
		await loaded;
		await tick();
		assert.equal(output.textContent, '40x20');

		const failed = new Promise((resolve) =>
			image.addEventListener('error', resolve, { once: true })
		);
		image.src = 'data:image/png,broken';
		await failed;
		await tick();
		assert.equal(output.textContent, '0x0');

		button.click();
		await tick();
		const [replacement] = target.querySelectorAll('img');
		const ready = new Promise((resolve) =>
			replacement.addEventListener('load', resolve, { once: true })
		);
		replacement.src = src;
		await ready;
		await tick();
		assert.equal(output.textContent, '40x20');

		// A late event from the removed image must not overwrite the new dimensions.
		image.dispatchEvent(new Event('error'));
		await tick();
		assert.equal(output.textContent, '40x20');
	}
});
