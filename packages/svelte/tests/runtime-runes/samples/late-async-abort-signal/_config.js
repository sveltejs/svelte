import { tick } from 'svelte';
import { test } from '../../test';
import { async_mode } from '../../../helpers.js';
import {
	disable_async_mode_flag,
	enable_async_mode_flag
} from '../../../../src/internal/flags/index.js';

// `getAbortSignal()` is called while async mode is off. When the signal aborts after async mode was turned on,
// the batch that aborted it still has to be merged into the one that is waiting for the aborted work
export default test({
	mode: ['client'],
	compileOptions: { experimental: { async: true } },
	props: { enable: enable_async_mode_flag },

	before_test() {
		disable_async_mode_flag();
	},

	after_test() {
		if (async_mode) enable_async_mode_flag();
		else disable_async_mode_flag();
	},

	async test({ assert, target }) {
		const [show, count] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		show.click();
		await tick();
		count.click();
		await tick();

		await new Promise((fulfil) => setTimeout(fulfil, 100));
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>one 1</p>');
	}
});
