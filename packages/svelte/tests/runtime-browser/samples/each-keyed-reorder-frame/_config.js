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

		// Simulate a browser without moveBefore. A shadow tree can hide the
		// frame from any query on the list, but moving its host still reloads it.
		const host = document.createElement('section');
		frame.replaceWith(host);
		host.attachShadow({ mode: 'closed' }).append(frame);
		const draft = frame.contentDocument;
		ok(draft);
		draft.body.innerHTML = '<textarea>Draft</textarea>';
		Object.defineProperty(target, 'moveBefore', { value: undefined, configurable: true });
		const last = target.querySelectorAll('button')[1];
		last.focus();
		flushSync(() => last.click());
		assert.equal(frame.contentDocument, draft);
		assert.equal(frame.contentDocument?.querySelector('textarea')?.value, 'Draft');

		sort.focus();
		flushSync(() => sort.click());
		assert.equal(document.activeElement, sort);
	}
});
