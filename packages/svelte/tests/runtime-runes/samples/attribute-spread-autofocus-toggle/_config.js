import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<button id="true">true</button>
		<button id="false">false</button>
		<button id="null">null</button>
		<button id="undefined">undefined</button>
		<button id="empty">empty</button>
		<button id="remove">remove</button>
		<button id="direct">direct</button>
		<output>
			<input id="spread" autofocus="">
			<input id="initial">
			<input id="plain">
			<input id="empty-attr" autofocus="">
			<input id="empty-spread" autofocus="">
		</output>
	`,

	async test({ assert, target, window }) {
		const [output] = target.querySelectorAll('output');
		const inputs = Array.from(output.querySelectorAll('input'));
		const [spread, initial, plain] = inputs;

		const click = (/** @type {string} */ id) => {
			flushSync(() => {
				/** @type {HTMLButtonElement} */ (target.querySelector('#' + id)).click();
			});
		};

		const check = (/** @type {boolean} */ value) => {
			assert.equal(spread.hasAttribute('autofocus'), value);
			assert.equal(spread.autofocus, value);
		};

		await Promise.resolve();
		check(true);
		assert.equal(initial.hasAttribute('autofocus'), false);
		assert.equal(initial.autofocus, false);
		assert.equal(window.document.activeElement, spread);

		for (const id of ['empty-attr', 'empty-spread']) {
			const input = /** @type {HTMLInputElement} */ (target.querySelector('#' + id));
			assert.equal(input.getAttribute('autofocus'), '');
			assert.equal(input.autofocus, true);
		}

		// An empty string represents a present boolean attribute
		click('empty');
		check(true);

		for (const state of ['false', 'null', 'undefined', 'remove']) {
			click(state);
			check(false);
			// Disabling autofocus does not move the current focus
			assert.equal(window.document.activeElement, spread);

			click('true');
			check(true);
			await Promise.resolve();
			assert.equal(window.document.activeElement, spread);
		}

		click('false');
		check(false);

		// Direct autofocus attributes are only applied on mount
		click('direct');
		assert.equal(plain.hasAttribute('autofocus'), false);
		assert.equal(plain.autofocus, false);
	}
});
