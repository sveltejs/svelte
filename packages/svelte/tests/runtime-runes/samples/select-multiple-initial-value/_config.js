import { test } from '../../test';

export default test({
	warnings: [],
	test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		assert.equal(output.textContent, '["a","b"]');
	}
});
