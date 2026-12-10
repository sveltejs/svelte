import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		assert.deepEqual(logs, [0, 1, 2]);
		assert.htmlEqual(target.innerHTML, '<p>doubled: 4</p><p>count: 2</p>');
	}
});
