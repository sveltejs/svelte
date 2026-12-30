import { test } from '../../assert';

export default test({
	async test({ assert, window }) {
		window.document.querySelector('button')?.click();
		await new Promise((r) => setTimeout(r, 200));

		const [a, b, c, d, e] = window.document.querySelectorAll('div');
		assert.equal(a.style.overflowX, 'auto');
		assert.equal(b.style.overflowY, 'scroll');
		assert.equal(c.style.overflow, 'var(--o)');
		assert.equal(d.style.overflow, 'var(--o)');
		assert.equal(e.style.overflowX, 'var(--o)');
		assert.equal(e.style.overflowY, 'var(--o)');
	}
});
