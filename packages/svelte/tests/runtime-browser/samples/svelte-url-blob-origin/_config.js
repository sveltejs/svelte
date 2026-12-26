import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		const output = page.locator('output');
		assert.equal(await output.textContent(), 'https://one.example');

		await page.locator('button').click();
		assert.equal(await output.textContent(), 'https://two.example');
	}
});
