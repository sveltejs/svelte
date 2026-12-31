import { flushSync } from 'svelte';
import { test } from '../../test';

// writing back what the user just typed loses the browser's validity state and partial numbers like `-`
export default test({
	test({ assert, target, window }) {
		const { HTMLInputElement } = /** @type {any} */ (window);
		const { get, set } = /** @type {any} */ (
			Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
		);

		for (const input of target.querySelectorAll('input')) {
			let writes = 0;
			Object.defineProperty(input, 'value', {
				get,
				set(value) {
					writes += 1;
					set.call(this, value);
				}
			});

			set.call(input, 'x');
			input.dispatchEvent(new window.Event('input', { bubbles: true }));
			flushSync();
			assert.equal(writes, 0);
		}

		assert.htmlEqual(target.querySelector('p')?.innerHTML ?? '', 'x x');
	}
});
