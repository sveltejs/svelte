import { test } from '../../test';

export default test({
	mode: ['client'],
	test({ assert, target, logs }) {
		const [discard] = target.querySelectorAll('button');
		discard.click();
		assert.deepEqual(logs, [
			[false, true, false],
			[false, true]
		]);
	}
});
