import { tick } from 'svelte';
import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		const [image] = target.querySelectorAll('img');
		const [output] = target.querySelectorAll('output');

		const loaded = new Promise((resolve) =>
			image.addEventListener('load', resolve, { once: true })
		);
		image.src =
			'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>';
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
	}
});
