import { flushSync } from 'svelte';
import { normalise_inspect_logs } from '../../../helpers.js';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},

	html: '<button>Increment</button><span></span><table><tbody><tr><td>0</td></tr></tbody></table><select><option></option></select><output>0</output>',

	test({ assert, target, logs, window }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const [span] = target.querySelectorAll('span');
		const [option] = target.querySelectorAll('option');

		assert.equal(window.document.title, 'Inspection');
		assert.equal(span.childNodes.length, 0);
		assert.equal(option.childNodes.length, 0);
		assert.equal(option.value, '');
		assert.deepEqual(logs, [
			'title',
			'init',
			0,
			0,
			'scoped',
			'init',
			0,
			'table',
			'init',
			0,
			'option',
			'init',
			0
		]);

		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, '1');
		assert.deepEqual(normalise_inspect_logs(logs), [
			'title',
			'init',
			0,
			0,
			'scoped',
			'init',
			0,
			'table',
			'init',
			0,
			'option',
			'init',
			0,
			'title',
			'update',
			1,
			1,
			'at HTMLButtonElement.click',
			'option',
			'update',
			1,
			'scoped',
			'update',
			1,
			'table',
			'update',
			1
		]);
	},

	test_ssr({ assert, logs }) {
		assert.deepEqual(logs, [
			'title',
			'init',
			0,
			'$inspect(',
			0,
			')',
			'scoped',
			'init',
			0,
			'table',
			'init',
			0,
			'option',
			'init',
			0
		]);
	}
});
