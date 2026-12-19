import { assert_ok, test } from '../../assert';

let expected_selection = '';

export default test({
	before_test() {
		const [first, second] = document.querySelectorAll('p');
		if (!first) return; // client-only mount

		const text = first.firstChild;
		assert_ok(text);
		window.getSelection()?.setBaseAndExtent(text, 1, text, 3);
		expected_selection = '23';

		// A genuine mismatch still needs to be repaired.
		second.textContent = 'stale';
	},

	html: '<p>123</p><p>246</p>',

	test({ assert }) {
		assert.equal(window.getSelection()?.toString(), expected_selection);
	}
});
