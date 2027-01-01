import { test } from '../../test';

export default test({
	ssrHtml: '<select><option value="a">a</option><option value="b" selected="">b</option></select>',
	test({ assert, target }) {
		const [select] = target.querySelectorAll('select');
		assert.equal(select.value, 'b');
		assert.equal(select.dataset.bound, 'true');
		assert.equal(select.options[1].dataset.bound, 'true');
	}
});
