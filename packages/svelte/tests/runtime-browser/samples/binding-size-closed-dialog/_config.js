import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		// The header is measured before showModal(), when the canvas has no layout box.
		assert.equal(target.querySelector('canvas')?.width, 300);
		assert.equal(target.querySelector('output')?.textContent, '300');
	}
});
