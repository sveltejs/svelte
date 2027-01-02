import { test } from '../../assert';

export default test({
	async test({ assert, window }) {
		const [canvas] = window.document.querySelectorAll('canvas');
		assert.equal(canvas.parentElement?.parentElement, window.document.body);

		// Writing the sidebar's cached width back to the canvas would keep it at 120px
		// even after ResizeObserver runs.
		assert.equal(canvas.width, 300);
		assert.equal(canvas.clientWidth, 300);
		assert.equal(canvas.nextElementSibling?.textContent, '300');
	}
});
