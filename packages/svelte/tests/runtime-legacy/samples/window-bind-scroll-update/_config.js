import { test } from '../../test';
import { vi } from 'vitest';

/** @type {Window['scrollBy']} */
let original_scrollBy;

export default test({
	before_test() {
		vi.useFakeTimers();

		Object.defineProperties(window, {
			pageYOffset: {
				value: 0,
				configurable: true,
				writable: true
			},
			pageXOffset: {
				value: 0,
				configurable: true,
				writable: true
			}
		});
		original_scrollBy = window.scrollBy;

		// @ts-ignore
		window.scrollBy = ({ top }) => {
			window.pageYOffset += top;
		};
	},

	after_test() {
		vi.useRealTimers();
		window.scrollBy = original_scrollBy;
	},

	async test({ assert, component, window }) {
		assert.equal(window.pageYOffset, 0);

		// clear the previous 'scrolling' state
		await vi.runAllTimersAsync();
		component.scrollY = 100;

		await vi.runAllTimersAsync();
		assert.equal(window.pageYOffset, 100);
	}
});
