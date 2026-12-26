import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [single, multiple] = target.querySelectorAll('select');

		assert.equal(single.selectedIndex, 0);
		assert.equal(multiple.selectedIndex, -1);
	}
});
