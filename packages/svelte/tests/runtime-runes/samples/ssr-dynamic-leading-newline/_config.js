import { test } from '../../test';

// The HTML parser drops the first newline inside `<pre>` and `<textarea>`,
// so the server has to emit an extra one for a dynamic leading newline to survive
export default test({
	withoutNormalizeHtml: true,

	ssrHtml:
		'<!--[--><pre>\nfoo</pre> <textarea>\nfoo</textarea> <textarea>\nfoo</textarea> <textarea>\nfoo</textarea> <textarea>\nfoo</textarea><!--]-->',

	test({ assert, target }) {
		const pre = target.querySelector('pre');
		const textareas = target.querySelectorAll('textarea');

		assert.equal(pre?.textContent, '\nfoo');
		assert.equal(textareas[0].value, '\nfoo');
		assert.equal(textareas[1].value, '\nfoo');
		assert.equal(textareas[2].value, '\nfoo');
		assert.equal(textareas[3].value, '\nfoo');
	}
});
