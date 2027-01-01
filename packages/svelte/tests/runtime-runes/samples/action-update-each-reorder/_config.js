import { test } from '../../test';

export default test({
	test({ assert, logs }) {
		assert.deepEqual(logs, [
			'Apple, Banana, Cherry',
			'Apple, Banana, Cherry',
			'Apple, Banana, Cherry',
			'Apple, Banana, Cherry'
		]);
	}
});
