import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [details] = target.querySelectorAll('details');
		details.open = true;
		details.dispatchEvent(new Event('toggle'));
		assert.deepEqual(logs, [true]);
	}
});
