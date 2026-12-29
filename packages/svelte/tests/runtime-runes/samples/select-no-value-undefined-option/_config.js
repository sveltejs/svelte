import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [single, multiple, with_default, ...spreads] = target.querySelectorAll('select');

		assert.equal(single.selectedIndex, 0);
		assert.equal(multiple.selectedIndex, -1);
		assert.equal(with_default.selectedIndex, 1);

		// a spread select picks the undefined option, with or without a `value` key
		for (const select of spreads) {
			assert.equal(select.selectedIndex, 1);
		}
	}
});
