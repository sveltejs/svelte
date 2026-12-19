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

		async function focus_inside() {
			await page.frameLocator('iframe').locator('button').click();
			await page.evaluate(() => new Promise(requestAnimationFrame));
			assert.equal(await output.textContent(), 'false true false');
		}

		await focus_inside();

		// Tabbing out of the iframe can leave the page without a parent window blur.
		await page.keyboard.press('Tab');
		await page.evaluate(() => new Promise(requestAnimationFrame));
		assert.equal(await output.textContent(), 'false false true');

		await focus_inside();

		await output.click();
		assert.equal(await output.textContent(), 'true true true');

		// Focusing the iframe element itself differs from clicking inside it.
		await page.locator('iframe').focus();
		assert.equal(await output.textContent(), 'false true false');

		await button.click();
		// Focus moved directly from the iframe to the button, not via the body.
		assert.equal(await button.getAttribute('data-body'), 'false');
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
