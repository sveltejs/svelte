import { tick } from 'svelte';
import { test } from '../../test';

/**
 * Chromium can flush the batch of the binding's own listener before the delegated `oninput`
 * handler of the same keystroke runs, so that handler's rewrite ends up in a separate batch
 * @param {HTMLInputElement} input
 * @param {string} value
 */
async function type(input, value) {
	input.value = value;
	input.dispatchEvent(new InputEvent('input'));
	await Promise.resolve();
	input.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

export default test({
	async test({ assert, target, instance }) {
		await tick();
		const [input, draft] = target.querySelectorAll('input');

		// a rewrite in the same keystroke keeps the caret where the user typed
		input.focus();
		input.setSelectionRange(2, 2);
		input.value = 'AbC';
		input.setSelectionRange(2, 2);
		await type(input, 'AbC');
		await tick();
		await tick();
		assert.equal(input.value, 'ABC');
		assert.deepEqual([input.selectionStart, input.selectionEnd], [2, 2]);
		instance.resolve('AbC');
		await tick();
		assert.equal(input.value, 'ABC');

		// a handler that changes state the input doesn't show, through the same derived object,
		// doesn't bring back the text from before the rewrite
		draft.focus();
		await type(draft, 'a');
		await tick();
		await tick();
		assert.equal(draft.value, 'A');
		draft.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await tick();
		instance.resolve('a');
		await tick();
		await tick();
		assert.equal(draft.value, 'A');
		instance.resolve('A');
		await tick();
		await tick();
		assert.equal(draft.value, 'A');
		assert.htmlEqual(target.querySelector('span')?.outerHTML ?? '', '<span>A saved</span>');
	}
});
