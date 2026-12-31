import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const override_obj = /** @type {HTMLButtonElement} */ (target.querySelector('button.inner'));
		const [update_props, update_spread] = /** @type {NodeListOf<HTMLButtonElement>} */ (
			target.querySelectorAll('button:not(.inner)')
		);
		const [legacy_p, runes_p, shadowed_p] = target.querySelectorAll('p');

		assert.htmlEqual(legacy_p.outerHTML, '<p>default</p>');
		assert.htmlEqual(runes_p.outerHTML, '<p>default</p>');
		assert.htmlEqual(shadowed_p.outerHTML, '<p>1 (1)</p>');

		flushSync(() => {
			update_props.click();
		});
		assert.htmlEqual(legacy_p.outerHTML, '<p>updated</p>');
		assert.htmlEqual(runes_p.outerHTML, '<p>updated</p>');

		flushSync(() => {
			override_obj.click();
		});
		assert.htmlEqual(shadowed_p.outerHTML, '<p>99 (2)</p>');

		flushSync(() => {
			update_spread.click();
		});
		assert.htmlEqual(shadowed_p.outerHTML, '<p>99 (2)</p>');
	}
});
