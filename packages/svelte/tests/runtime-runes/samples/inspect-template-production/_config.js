import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: false
	},

	html: '<button>Increment</button><span></span><select><option></option><option></option></select><output>0</output>',
	ssrHtml:
		'<button>Increment</button><span></span><select><option></option><option></option></select><output>0</output>',

	test({ assert, target, logs, window }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, '1');
		assert.equal(window.document.title, 'Inspection');
		const [span] = target.querySelectorAll('span');
		assert.equal(span.childNodes.length, 0);
		for (const option of target.querySelectorAll('option')) {
			assert.equal(option.childNodes.length, 0);
			assert.equal(option.value, '');
		}
		assert.deepEqual(logs, []);
	},

	test_ssr({ assert, logs }) {
		assert.deepEqual(logs, []);
	}
});
