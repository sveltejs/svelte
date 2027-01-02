import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const value_el = () => target.querySelector('.value')?.textContent ?? '';
		const meta_el = () => target.querySelector('.meta')?.textContent ?? '';
		const btn = (/** @type {string} */ cls) =>
			/** @type {HTMLButtonElement} */ (target.querySelector(`.${cls}`));

		assert.equal(value_el(), 'initial|1');
		assert.equal(meta_el(), 'undefined|1');

		flushSync(() => {
			btn('edit').click();
		});
		assert.equal(value_el(), 'edited|2');

		// Writing an unrelated $$restProps key must preserve the child's edited array
		// while still notifying coarse-grained direct $$restProps reads.
		flushSync(() => {
			btn('disable').click();
		});
		assert.equal(value_el(), 'edited|2');
		assert.equal(meta_el(), 'true|2');

		// Writing the actual key in $$restProps must still update the child
		flushSync(() => {
			btn('set-value').click();
		});
		assert.equal(value_el(), 'from-rest|3');

		// Same-reference object mutation notifications must still fire for legacy props
		flushSync(() => {
			btn('set-shared').click();
		});
		assert.equal(value_el(), 'shared|4');

		flushSync(() => {
			btn('mutate-shared').click();
		});
		assert.equal(value_el(), 'shared,more|5');

		// Deleting the key from $$restProps falls back to the explicit {value} prop
		flushSync(() => {
			btn('delete-value').click();
		});
		assert.equal(value_el(), 'initial|6');
	}
});
