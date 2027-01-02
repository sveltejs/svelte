import { test } from '../../assert';

export default test({
	mode: ['client', 'hydrate'],
	async test_browser({ assert, page }) {
		const input = page.locator('input');
		const output = page.locator('output');

		await input.fill('edited');
		assert.equal(await output.textContent(), 'edited');

		await page.getByRole('button', { name: 'Reset' }).click();
		await page.evaluate(() => new Promise((resolve) => setTimeout(resolve)));

		assert.equal(await input.inputValue(), 'initial');
		assert.equal(await output.textContent(), 'initial');
	}
});
