import { test } from '../../assert';

export default test({
	compileOptions: { experimental: { async: true } },

	async test({ assert, target, waitUntil }) {
		const [output] = target.querySelectorAll('output');
		const [canvas] = target.querySelectorAll('canvas');
		await waitUntil(() => output.textContent?.startsWith('true'));

		// A replayed load must still update the object created by onload.
		assert.equal(output.textContent, 'true 20');

		// Changing the width after drawing would clear the canvas.
		assert.equal(canvas.width, 40);
		assert.equal(canvas.getContext('2d')?.getImageData(0, 0, 1, 1).data[3], 255);
	}
});
