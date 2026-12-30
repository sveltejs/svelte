import { test } from '../../assert';

const wait = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

export default test({
	async test({ assert, window }) {
		const [toggle, loaded] = window.document.querySelectorAll('button');

		toggle.click();
		await wait(30);
		loaded.click();
		await wait(200);

		const [a, b, c, d, e, f, g, h] = window.document.querySelectorAll('div');

		// changes that happened during the transition are kept
		assert.equal(a.style.overflowY, '');
		assert.equal(b.style.overflowY, '');
		assert.equal(b.style.overflowX, '');
		assert.equal(c.style.overflowX, 'auto');
		assert.equal(c.style.overflowY, 'scroll');

		assert.equal(d.style.overflowX, '');
		assert.equal(d.style.overflowY, 'auto');
		assert.equal(d.style.getPropertyPriority('overflow-y'), 'important');

		assert.equal(g.style.overflow, 'var(--o)');
		assert.equal(h.style.overflowY, 'scroll');
		assert.equal(window.getComputedStyle(h).overflowX, 'auto');

		// the intro cleans up after an interrupted outro
		toggle.click();
		await wait(30);
		assert.equal(e.style.overflow, 'hidden');
		assert.equal(f.style.overflow, 'hidden');
		toggle.click();
		await wait(200);
		assert.equal(e.style.overflowX, 'auto');
		assert.equal(e.style.overflowY, '');
		assert.equal(f.style.overflowX, 'auto');
		assert.equal(f.style.overflowY, '');
	}
});
