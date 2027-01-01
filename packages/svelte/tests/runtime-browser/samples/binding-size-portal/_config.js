import { test } from '../../assert';

export default test({
	async test({ assert, window }) {
		// The header is measured while the sidebar still constrains the canvas to 120px,
		// before the attachment moves its wrapper to the body.
		const canvas = window.document.body.querySelector('canvas');
		assert.equal(canvas?.width, 300);
		assert.equal(canvas?.nextElementSibling?.textContent, '300');
	}
});
