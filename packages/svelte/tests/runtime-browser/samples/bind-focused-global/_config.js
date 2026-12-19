import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		const output = page.locator('output');
		const button = page.getByRole('button', { name: 'outside' });
		assert.equal(await output.textContent(), 'true true true');

		await button.click();
		assert.equal(await output.textContent(), 'true true false');

		await output.click();
		assert.equal(await output.textContent(), 'true true true');

		await page.frameLocator('iframe').locator('button').click();
		assert.equal(await output.textContent(), 'false true false');

		await output.click();
		assert.equal(await output.textContent(), 'true true true');

		// Focusing the iframe element itself differs from clicking inside it.
		await page.locator('iframe').focus();
		assert.equal(await output.textContent(), 'false true false');

		await button.click();
		assert.equal(await output.textContent(), 'true true false');

		// Tabbing backwards from the first button leaves the document.
		await page.keyboard.press('Shift+Tab');
		assert.equal(await output.textContent(), 'false false true');

		await button.click();
		assert.equal(await output.textContent(), 'true true false');

		// A focus trap can restore focus synchronously when the iframe is removed.
		await page.locator('iframe').focus();
		await button.evaluate((button) => {
			document.addEventListener('focusout', () => button.focus(), { once: true });
		});
		await page.getByRole('button', { name: 'remove' }).dispatchEvent('click');
		assert.equal(await page.locator('iframe').count(), 0);
		assert.deepEqual(await page.pageErrors(), []);
		assert.equal(await output.textContent(), 'true true false');
	}
});
