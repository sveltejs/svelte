import { test } from '../../assert';

export default test({
	mode: ['client', 'hydrate'],
	async test_browser({ assert, page }) {
		const output = page.locator('output');
		assert.equal(await output.textContent(), '');

		await page.getByRole('button').click();
		assert.equal(await output.textContent(), '2');
	}
});
