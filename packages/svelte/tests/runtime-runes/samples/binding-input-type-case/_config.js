import { test } from '../../test';

export default test({
	html: `<input type="CHECKBOX"><input type="FILE"><input type="FILE"><input type="CHECKBOX" value="a">`,
	ssrHtml: `<input type="CHECKBOX" checked><input type="FILE"><input type="FILE"><input type="CHECKBOX" value="a" checked>`,
	test({ assert, target }) {
		const inputs = target.querySelectorAll('input');
		assert.equal(inputs[0].checked, true);
		assert.equal(inputs[3].checked, true);
	}
});
