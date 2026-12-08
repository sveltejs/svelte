import { flushSync } from 'svelte';
import { test } from '../../test';
import { normalise_trace_logs } from '../../../helpers.js';

export default test({
	compileOptions: {
		dev: true
	},

	skip_no_async: true,

	test({ assert, target, logs }) {
		const [output] = target.querySelectorAll('output');
		const [discard, show] = target.querySelectorAll('button');

		logs.length = 0;

		flushSync(() => discard.click());
		flushSync(() => show.click());

		assert.htmlEqual(output.innerHTML, '1');
		assert.deepEqual(normalise_trace_logs(logs), [
			{ log: 'traced' },
			{ log: '$state', highlighted: true },
			{ log: 'show', highlighted: false },
			{ log: true },
			{ log: '$state', highlighted: false },
			{ log: 'object.x', highlighted: false },
			{ log: 1 }
		]);
	}
});
