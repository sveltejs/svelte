import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		const button = target.querySelector('button');
		const boxes = target.querySelectorAll('.box');
		const second = boxes[1];

		const initial_top = second.getBoundingClientRect().top;

		button?.click();
		// let the batch flush and the outros start
		await new Promise((resolve) => setTimeout(resolve, 50));

		// the timed outro must have measured the second box at its original
		// position, not after the zero-duration outro collapsed the first box (#19442)
		assert.equal(window.__measured_top, initial_top);
	}
});
