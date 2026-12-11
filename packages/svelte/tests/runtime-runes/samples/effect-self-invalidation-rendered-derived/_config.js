import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		assert.deepEqual(logs, [0, 1, 2]);
		assert.htmlEqual(target.innerHTML, '<p>2 * 2 = 4</p>');
	}
});
