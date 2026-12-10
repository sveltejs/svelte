import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		const toggle = /** @type {HTMLButtonElement} */ (target.querySelector('#toggle'));
		const inc_tick = /** @type {HTMLButtonElement} */ (target.querySelector('#tick'));

		assert.htmlEqual(
			output.innerHTML,
			'<div><button id="panel" data-inner="true">0:0</button><ul><li>a:0</li><li>b:0</li></ul></div>'
		);

		// Toggle outer/inner and each items off then on in one flush, plus update tick_val in the same flush
		flushSync(() => toggle.click());
		assert.htmlEqual(
			output.innerHTML,
			'<div><button id="panel" data-inner="true">1:0</button><ul><li>a:1</li><li>b:1</li></ul></div>'
		);

		// Subsequent external updates and events inside the branch continue working
		flushSync(() => inc_tick.click());
		const panel = /** @type {HTMLButtonElement} */ (target.querySelector('#panel'));
		flushSync(() => panel.click());

		assert.htmlEqual(
			output.innerHTML,
			'<div><button id="panel" data-inner="true">2:1</button><ul><li>a:2</li><li>b:2</li></ul></div>'
		);
	}
});
