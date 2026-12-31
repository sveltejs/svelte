import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		const [first, second] = target.querySelectorAll('input');
		assert.equal(first.autofocus, false);
		assert.equal(second.autofocus, true);
		assert.equal(document.activeElement, second);
	}
});
