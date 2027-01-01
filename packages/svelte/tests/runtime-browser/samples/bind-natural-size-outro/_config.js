import { tick } from 'svelte';
import { test } from '../../assert';

let hydrating = false;

export default test({
	before_test() {
		hydrating = document.querySelector('img') !== null;
	},

	async test({ assert, target, waitUntil }) {
		const [image] = target.querySelectorAll('img');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// A real error follows the initial write on mount. A replayed error is already reflected in it.
		const initial = hydrating ? 1 : 2;
		await waitUntil(() => output.textContent?.startsWith('true') ?? false);
		assert.equal(output.textContent, `true 0 ${initial}`);

		const loaded = new Promise((resolve) =>
			image.addEventListener('load', resolve, { once: true })
		);
		image.src =
			'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>';
		await loaded;
		await tick();
		assert.equal(output.textContent, `true 40 ${initial + 1}`);

		button.click();
		await tick();
		const failed = new Promise((resolve) =>
			image.addEventListener('error', resolve, { once: true })
		);
		image.src = 'data:image/png,broken-again';
		await failed;
		await tick();
		assert.equal(output.textContent, `true 40 ${initial + 1}`);

		// Reversing the outro should update the same element's binding.
		button.click();
		await tick();
		assert.equal(target.querySelector('img'), image);
		assert.equal(output.textContent, `true 0 ${initial + 2}`);
	}
});
