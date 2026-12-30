import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		// changes right after mounting are ignored
		await page.waitForTimeout(200);
		await page.getByRole('button').click();
		await page.waitForTimeout(1000);

		// a change to one axis doesn't interrupt a smooth scroll of the other
		assert.equal(await page.evaluate(() => scrollY), 1000);
	}
});
