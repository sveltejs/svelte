import { flushSync, tick } from 'svelte';
import { test } from '../../test';
import { async_mode } from '../../../helpers.js';
import {
	disable_async_mode_flag,
	enable_async_mode_flag
} from '../../../../src/internal/flags/index.js';

// An effect throws while async mode is off, and the app moves on. When async mode is turned on later,
// the failed batch must not affect what the first `await` sees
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

	async test({ assert, target, logs }) {
		const [next, show] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		next.click();
		assert.throws(() => flushSync(), 'oops');
		next.click();
		flushSync();
		next.click();
		flushSync();
		assert.htmlEqual(output.innerHTML, '<p>3 0</p>');

		show.click();
		await tick();
		await tick();
		assert.deepEqual(logs, ['load 3']);
		assert.htmlEqual(output.innerHTML, '<p>3 0</p><p>item 3</p>');
	}
});
