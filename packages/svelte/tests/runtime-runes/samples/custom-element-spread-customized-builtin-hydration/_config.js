import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	test({ assert, target, warnings, hydrate }) {
		const card = /** @type {HTMLDivElement} */ (target.querySelector('div'));
		const p = target.querySelector('p');

		hydrate();

		assert.equal(target.querySelector('div'), card);
		assert.equal(target.querySelector('p'), p);
		assert.equal(card.shadowRoot?.querySelector('h2')?.textContent, 'Hello');
		assert.equal(target.querySelector('p')?.textContent, 'After');
		assert.deepEqual(warnings, []);
	}
});
