import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		// changes right after mounting are ignored
		await page.waitForTimeout(150);

		// the scroll caused by one binding doesn't end the animation via the other one
		await page.getByRole('button', { name: 'jump, then animate' }).click();
		await page.waitForTimeout(500);

		assert.equal(await page.evaluate(() => scrollY), 500);
		assert.equal(await page.locator('output').textContent(), '500');

		// neither binding interrupts a scroll that they didn't cause
		await page.getByRole('button', { name: 'write during scroll' }).click();
		await page.waitForTimeout(100);

		assert.equal(await page.locator('output').textContent(), '1100');
		assert.equal(await page.evaluate(() => scrollY), 1000);
	}
});
