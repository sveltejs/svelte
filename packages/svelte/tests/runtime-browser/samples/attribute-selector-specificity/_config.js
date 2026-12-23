import { assert_ok, test } from '../../assert';

export default test({
	test({ assert, target, window }) {
		const textarea = target.querySelector('textarea');
		assert_ok(textarea);
		assert.equal(window.getComputedStyle(textarea).color, 'rgb(255, 0, 0)');

		const div = target.querySelector('div');
		assert_ok(div);
		assert.equal(window.getComputedStyle(div).backgroundColor, 'rgb(255, 0, 0)');

		const p = target.querySelector('p');
		assert_ok(p);
		assert.equal(window.getComputedStyle(p).color, 'rgb(255, 0, 0)');
	}
});
