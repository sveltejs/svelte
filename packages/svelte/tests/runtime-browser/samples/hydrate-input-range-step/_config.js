import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		const [input] = target.querySelectorAll('input');

		// Without a min, removing the value attribute changes the step base from 5 to 0.
		assert.equal(input.value, '6');
		assert.equal(input.validity.stepMismatch, false);
	}
});
