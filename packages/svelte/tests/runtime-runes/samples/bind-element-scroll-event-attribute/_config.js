import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [div] = target.querySelectorAll('div');
		div.scrollLeft = 20;
		div.scrollTop = 30;
		div.dispatchEvent(new Event('scroll'));
		assert.deepEqual(logs, [20, 30]);
	}
});
