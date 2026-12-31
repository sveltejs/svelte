import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const own = /** @type {NodeListOf<HTMLInputElement>} */ (
			target.querySelectorAll('p.own input')
		);

		for (const input of own) {
			input.click();
			flushSync();
		}

		assert.deepEqual(
			Array.from(target.querySelectorAll('p.own'), (p) =>
				/** @type {string} */ (p.textContent).replace(/\s+/g, ' ').trim()
			),
			['t: a,b', 'd: a,b', 'l: a,b']
		);
		assert.deepEqual(
			Array.from(own, (input) => input.checked),
			[true, true, true, true, true, true]
		);

		// renders that are bound to the same place are still one group
		for (const name of ['shared', 'field', 'alias']) {
			for (const input of target.querySelectorAll(`input.${name}`)) {
				/** @type {HTMLInputElement} */ (input).click();
				flushSync();
			}

			assert.equal(target.querySelector(`p.${name}`)?.textContent, 'x,y', name);
		}
	}
});
