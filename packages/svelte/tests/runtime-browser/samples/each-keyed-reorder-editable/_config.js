import { flushSync } from 'svelte';
import { test, ok } from '../../assert';

export default test({
	test({ assert, target }) {
		const button = target.querySelector('button');
		const editor = target.querySelectorAll('div')[2];
		const text = editor.firstChild;
		const selection = document.getSelection();
		ok(button && text && selection);
		editor.focus();
		selection.setBaseAndExtent(text, 4, text, 1);
		flushSync(() => button.click());

		assert.equal(target.querySelector('article div'), editor);
		assert.equal(document.activeElement, editor);
		assert.equal(selection.anchorNode, text);
		assert.equal(selection.anchorOffset, 4);
		assert.equal(selection.focusNode, text);
		assert.equal(selection.focusOffset, 1);
	}
});
