import { test } from '../../test';

/** https://github.com/sveltejs/svelte/issues/20013 */
export default test({
	mode: ['client', 'hydrate', 'server'],

	ssrHtml: `<div id="object-literal" style="color: red;">hi</div>`,

	test({ assert, target }) {
		const el = /** @type {HTMLElement} */ (target.querySelector('#object-literal'));

		assert.equal(el.style.color, 'red');
		assert.equal(el.getAttribute('style'), 'color: red;');
	}
});
