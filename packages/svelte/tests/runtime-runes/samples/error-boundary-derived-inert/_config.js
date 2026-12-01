import { flushSync, fork } from 'svelte';
import { async_mode } from '../../../helpers.js';
import { test } from '../../test';

export default test({
	test({ assert, target, logs, warnings }) {
		const buttons = target.querySelectorAll('button');
		const outputs = target.querySelectorAll('output');

		for (let i = 0; i < buttons.length; i++) {
			assert.htmlEqual(outputs[i].innerHTML, i > 1 ? '12 0 12' : '2 0 2');

			// A live fork forces the alternating updates to check dependencies in a batch's view,
			// rather than in the real world. The error is still caught outside the fork.
			const pending = i % 2 === 1 && async_mode ? fork(() => {}) : null;

			try {
				buttons[i].click();
				flushSync();
			} finally {
				pending?.discard();
			}

			assert.deepEqual(logs, Array(i + 1).fill('boom'));
			assert.htmlEqual(outputs[i].innerHTML, '');
		}

		assert.deepEqual(warnings, []);
	}
});
