import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	before_test() {
		const [input] = window.document.querySelectorAll('input');
		if (!input) return;
		input.checked = false;
	},

	async test({ assert, target }) {
		await tick();
		await tick();
		const [form] = target.querySelectorAll('form');
		const [input] = target.querySelectorAll('input');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.equal(output.innerHTML, 'false');
		assert.equal(input.checked, false);
		assert.equal(new FormData(form).get('active'), null);

		// subsequent updates to the spread must not be suppressed
		flushSync(() => button.click());
		assert.equal(input.checked, true);
		assert.equal(new FormData(form).get('active'), 'on');
	}
});
