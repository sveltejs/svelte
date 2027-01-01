import { test } from '../../assert';

export default test({
	mode: ['client', 'hydrate'],
	async test_browser({ assert, page }) {
		const add = page.getByRole('button', { name: 'Add' });
		// Native reset can run after the handler's state change has flushed.
		await page.getByRole('button', { name: 'Reset' }).click();
		await add.click();
		await add.click();
		assert.equal(await page.locator('output').textContent(), '2');
	}
});
