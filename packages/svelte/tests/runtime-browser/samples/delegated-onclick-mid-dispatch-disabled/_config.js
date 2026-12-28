import { ok, test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		const button = page.locator('button');
		const output = page.locator('p');

		// A trusted click triggers a microtask checkpoint between listeners.
		await button.locator('span').click();
		assert.equal(await button.isDisabled(), true);
		assert.equal(await output.textContent(), 'attach: 1, onclick: 1');

		// Clicking the child of an already disabled button must still be ignored.
		const rect = await button.locator('span').boundingBox();
		ok(rect);
		await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
		assert.equal(await output.textContent(), 'attach: 1, onclick: 1');

		// A programmatic click can reach an ancestor that was already disabled.
		await button.locator('span').dispatchEvent('click');
		assert.equal(await output.textContent(), 'attach: 2, onclick: 1');
	}
});
