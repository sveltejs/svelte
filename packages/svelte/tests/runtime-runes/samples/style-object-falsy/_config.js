import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate', 'server'],

	ssrHtml: `<div id="conditional" style="opacity: 0;">hi</div><button id="toggle">on</button>`,

	test({ assert, target }) {
		const el = /** @type {HTMLElement} */ (target.querySelector('#conditional'));

		assert.equal(el.getAttribute('style'), 'opacity: 0;');
		assert.notOk(el.getAttribute('style')?.includes('false'));

		target.querySelector('#toggle')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		flushSync();

		assert.equal(el.style.color, 'red');
	}
});
