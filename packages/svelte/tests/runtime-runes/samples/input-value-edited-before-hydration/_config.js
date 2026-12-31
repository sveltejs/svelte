import { flushSync } from 'svelte';
import { test } from '../../test';

// writing back what the user typed before hydration loses a partial number like `-` and `minlength` validity
export default test({
	mode: ['hydrate'],
	test({ assert, target, window, hydrate }) {
		const { HTMLInputElement } = /** @type {any} */ (window);
		const { get, set } = /** @type {any} */ (
			Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
		);
		let writes = 0;

		// jsdom has no `badInput` or `tooShort`, so report what a browser would after such an edit
		const [amount, name] = target.querySelectorAll('input');
		Object.defineProperty(amount, 'validity', { value: { badInput: true } });
		Object.defineProperty(name, 'validity', { value: { tooShort: true } });

		for (const input of [amount, name]) {
			Object.defineProperty(input, 'value', {
				get,
				set(value) {
					writes += 1;
					set.call(this, value);
				}
			});
		}

		hydrate();
		flushSync();
		assert.equal(writes, 0);
	}
});
