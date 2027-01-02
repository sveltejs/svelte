import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [add_column, add_row] = target.querySelectorAll('button');

		/**
		 * @param {string} lang
		 * @param {string} code
		 */
		const click = (lang, code) => {
			/** @type {HTMLInputElement} */ (
				target.querySelector(`input[name="${lang}"][value="${code}"]`)
			).click();
			flushSync();
		};
		const text = () => target.querySelector('p')?.textContent;

		// the inputs of a column are in different rows
		click('fr', 'a');
		click('de', 'a');
		click('fr', 'b');
		assert.equal(text(), 'fr: a,b de: a it: ');

		add_column.click();
		flushSync();
		click('it', 'b');
		click('de', 'b');
		assert.equal(text(), 'fr: a,b de: a,b it: b');

		add_row.click();
		flushSync();
		click('de', 'c');
		assert.equal(text(), 'fr: a,b de: a,b,c it: b');
	}
});
