import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [single, multiple, with_default] = target.querySelectorAll('select');

		assert.equal(single.selectedIndex, 0);
		assert.equal(multiple.selectedIndex, -1);
		assert.equal(with_default.selectedIndex, 1);
	}
});
