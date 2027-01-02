import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const ref_el = () => target.querySelector('.ref')?.textContent ?? '';
		const value_el = () => target.querySelector('.value')?.textContent ?? '';
		const btn = (/** @type {string} */ cls) =>
			/** @type {HTMLButtonElement} */ (target.querySelector(`.${cls}`));

		assert.equal(ref_el(), 'DIV');
		assert.equal(value_el(), 'empty');

		// Edit $bindable('') locally
		flushSync(() => {
			btn('edit-value').click();
		});
		assert.equal(value_el(), 'edited');

		// Replacing parent objects while props remain undefined must preserve local values
		flushSync(() => {
			btn('replace-config').click();
			btn('replace-form').click();
		});
		assert.equal(ref_el(), 'DIV');
		assert.equal(value_el(), 'edited');

		// Once parent provides defined values, they take over
		flushSync(() => {
			btn('set-config-ref').click();
			btn('set-form-value').click();
		});
		assert.equal(ref_el(), 'EXTERNAL');
		assert.equal(value_el(), 'server');

		// Removing defined parent values must revert to the declared fallbacks
		flushSync(() => {
			btn('clear-config-ref').click();
			btn('clear-form-value').click();
		});
		assert.equal(ref_el(), 'lost');
		assert.equal(value_el(), 'empty');
	}
});
