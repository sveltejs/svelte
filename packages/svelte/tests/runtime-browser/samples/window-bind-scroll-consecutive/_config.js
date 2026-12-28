import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		// changes right after mounting are ignored
		await page.waitForTimeout(150);

		await page.getByRole('button').click();
		await page.waitForTimeout(500);

		// every change is applied, not just the first one
		assert.equal(await page.evaluate(() => `${scrollX} ${scrollY}`), '50 500');
		assert.equal(await page.locator('output').textContent(), '50 500');
	}
});
