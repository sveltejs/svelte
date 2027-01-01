import { test } from '../../assert';

export default test({
	before_test() {
		// Chromium may have already focused the first input from the server markup.
		document.querySelector('input')?.blur();
	},

	test({ assert, target }) {
		const [first, second] = target.querySelectorAll('input');
		assert.equal(first.autofocus, false);
		assert.equal(second.autofocus, true);
		assert.equal(document.activeElement, second);
	}
});
