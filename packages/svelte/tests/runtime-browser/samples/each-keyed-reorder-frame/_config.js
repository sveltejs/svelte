import { flushSync } from 'svelte';
import { test, ok } from '../../assert';

export default test({
	test({ assert, target }) {
		const [, button, sort] = target.querySelectorAll('button');
		const frame = target.querySelector('iframe');
		ok(frame && button && sort);

		const editor = frame.contentWindow;
		ok(editor);
		editor.document.body.innerHTML = '<textarea>Draft</textarea>';

		button.focus();
		flushSync(() => button.click());

		assert.equal(target.querySelector('button'), button);
		assert.equal(frame.contentWindow, editor);
		assert.equal(frame.contentDocument?.querySelector('textarea')?.value, 'Draft');

		sort.focus();
		flushSync(() => sort.click());
		assert.equal(document.activeElement, sort);
	}
});
