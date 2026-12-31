import { flushSync } from 'svelte';
import { test } from '../../test';
import { normalise_inspect_logs } from '../../../helpers.js';

export default test({
	compileOptions: {
		dev: true
	},

	async test({ target, assert, logs }) {
		const [sort_nested, sort_throw, inc] = target.querySelectorAll('button');

		flushSync(() => {
			sort_nested.click();
		});

		flushSync(() => {
			sort_throw.click();
		});

		flushSync(() => {
			inc.click();
		});

		assert.deepEqual(normalise_inspect_logs(logs), [
			[3, 1, 2],
			0,
			[1, 2, 3],
			'at HTMLButtonElement.sort_nested',
			1,
			'at HTMLButtonElement.click'
		]);
	}
});
