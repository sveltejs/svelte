import { test } from '../../assert';

export default test({
	mode: ['client', 'hydrate'],
	async test_browser({ assert, page }) {
		const output = page.locator('output');
		const add = page.getByRole('button', { name: 'Add' });

		await page.getByRole('button', { name: 'Reset' }).click();
		assert.equal(await output.textContent(), '0');
		await add.click();
		assert.equal(await output.textContent(), '1');
		await add.click();
		assert.equal(await output.textContent(), '2');
	}
});
