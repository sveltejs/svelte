import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		const select = page.locator('select');
		const output = page.locator('output');
		const frame = () => page.evaluate(() => new Promise(requestAnimationFrame));

		await select.focus();
		await page.keyboard.press('ArrowDown');
		assert.equal(await output.textContent(), '1');

		// Move back to the first option without moving focus.
		await page.keyboard.press('z');
		assert.equal(await select.inputValue(), '0');
		await page.keyboard.press('ArrowDown');
		assert.equal(await output.textContent(), '1');

		// Let the native keyboard scroll finish before scrolling away.
		await select.blur();
		await frame();
		const scroll_top = await select.evaluate((node) => {
			node.scrollTop = node.scrollHeight / 2;
			return node.scrollTop;
		});
		assert.isAbove(scroll_top, 0);

		// Changing another option should not scroll the selection back into view.
		await page.locator('button').click();
		await frame();
		await frame();
		assert.equal(await select.locator('option').last().getAttribute('value'), '20');
		assert.equal(await select.evaluate((node) => node.scrollTop), scroll_top);
	}
});
