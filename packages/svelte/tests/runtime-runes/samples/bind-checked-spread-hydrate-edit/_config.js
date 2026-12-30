import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	before_test() {
		// change the server-rendered inputs before hydration, as a user could
		const [with_getter, with_defaults, with_value] = window.document.querySelectorAll('input');
		if (!with_value) return;

		with_getter.checked = false;
		with_defaults.checked = false;
		with_value.checked = true;
	},

	test({ assert, target }) {
		flushSync();
		const inputs = target.querySelectorAll('input');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const checked = () => Array.from(inputs, (input) => input.checked);

		assert.deepEqual(checked(), [false, false, true]);
		assert.equal(output.innerHTML, 'false false true');

		// later updates of the spread still apply
		flushSync(() => button.click());
		assert.deepEqual(checked(), [true, false, true]);
	}
});
