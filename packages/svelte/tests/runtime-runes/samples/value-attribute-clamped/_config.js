import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [set_11, set_14] = target.querySelectorAll('button');
		const elements = target.querySelectorAll('progress[max], meter');
		const zero_progresses = target.querySelectorAll('progress:not([max])');

		assert.equal(elements.length, 6);
		assert.equal(zero_progresses.length, 2);

		// A missing progress value also reads as zero, but means indeterminate progress.
		for (const progress of zero_progresses) {
			assert.equal(progress.getAttribute('value'), '0');
			assert.equal(/** @type {HTMLProgressElement} */ (progress).position, 0);
		}

		flushSync(() => set_11.click());

		// The getters are clamped to max, but the attributes must also reflect the updated state.
		for (const element of elements) {
			assert.equal(element.getAttribute('value'), '11');
		}

		flushSync(() => set_14.click());

		for (const element of elements) {
			assert.equal(/** @type {HTMLProgressElement | HTMLMeterElement} */ (element).value, 11);
		}
	}
});
