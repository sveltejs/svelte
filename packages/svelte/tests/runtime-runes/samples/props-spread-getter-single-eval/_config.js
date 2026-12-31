import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const bump = /** @type {HTMLButtonElement} */ (target.querySelector('.bump'));
		const log = /** @type {HTMLButtonElement} */ (target.querySelector('.log'));
		const p = target.querySelector('p');

		assert.htmlEqual(p?.outerHTML ?? '', '<p>1 | [] | now: 3</p>');

		flushSync(() => {
			log.click();
		});
		assert.htmlEqual(p?.outerHTML ?? '', '<p>1 | [3] | now: 3</p>');

		flushSync(() => {
			bump.click();
		});
		flushSync(() => {
			log.click();
		});
		assert.htmlEqual(p?.outerHTML ?? '', '<p>2 | [3,4] | now: 4</p>');
	}
});
