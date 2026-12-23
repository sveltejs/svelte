import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		assert.equal(target.querySelector('canvas')?.width, 200);
	}
});
