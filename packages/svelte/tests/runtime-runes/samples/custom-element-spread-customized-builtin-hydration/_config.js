import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	snapshot(target) {
		return { card: target.querySelector('div'), p: target.querySelector('p') };
	},
	test({ assert, target, warnings }) {
		const card = /** @type {HTMLDivElement} */ (target.querySelector('div'));

		assert.equal(card.shadowRoot?.querySelector('h2')?.textContent, 'Hello');
		assert.equal(target.querySelector('p')?.textContent, 'After');
		assert.deepEqual(warnings, []);
	}
});
