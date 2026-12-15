import { flushSync, fork } from 'svelte';
import { async_mode } from '../../../helpers.js';
import { test } from '../../test';

export default test({
	test({ assert, target, warnings }) {
		const sections = target.querySelectorAll('section');
		assert.equal(sections.length, 4);

		for (const [i, section] of sections.entries()) {
			const [assign, update] = section.querySelectorAll('button');
			const [output] = section.querySelectorAll('output');
			assert.equal(output.textContent, '1');

			if (i >= 2) {
				assign.click();
				flushSync();
				assert.equal(output.textContent, '10');
			}

			// A live fork forces dependency checks to use the batch's view.
			const pending = async_mode && i % 2 === 1 ? fork(() => {}) : null;
			try {
				update.click();
				flushSync();
			} finally {
				pending?.discard();
			}

			assert.htmlEqual(section.innerHTML, '<output>boom</output>');
			assert.deepEqual(warnings, []);
		}
	}
});
