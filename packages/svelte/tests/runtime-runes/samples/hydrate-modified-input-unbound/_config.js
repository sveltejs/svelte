import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	skip_mode: ['client'],

	test({ assert, target, hydrate }) {
		const inputs = /** @type {NodeListOf<HTMLInputElement>} */ (target.querySelectorAll('input'));
		const textarea = /** @type {HTMLTextAreaElement} */ (target.querySelector('textarea'));
		const buttons = target.querySelectorAll('button');

		inputs[0].value = 'direct';
		inputs[1].value = 'spread';
		inputs[2].value = 'nullable spread';
		inputs[2].setSelectionRange(1, 4);
		textarea.value = 'textarea';
		inputs[3].checked = true;
		inputs[4].checked = true;
		inputs[5].checked = true;

		hydrate();
		flushSync();

		assert.equal(inputs[0].value, 'direct');
		assert.equal(inputs[1].value, 'spread');
		assert.equal(inputs[2].value, 'nullable spread');
		assert.equal(inputs[2].selectionStart, 1);
		assert.equal(inputs[2].selectionEnd, 4);
		assert.equal(textarea.value, 'textarea');
		assert.equal(inputs[3].checked, true);
		assert.equal(inputs[4].checked, true);
		assert.equal(inputs[5].checked, true);

		buttons[0].click();
		flushSync();
		buttons[1].click();
		flushSync();
		buttons[1].click();
		flushSync();

		assert.equal(inputs[0].value, 'updated');
		assert.equal(inputs[1].value, 'updated');
		assert.equal(inputs[2].value, 'updated');
		assert.equal(textarea.value, 'updated');
		assert.equal(inputs[3].checked, false);
		assert.equal(inputs[4].checked, false);
		assert.equal(inputs[5].checked, false);
	}
});
