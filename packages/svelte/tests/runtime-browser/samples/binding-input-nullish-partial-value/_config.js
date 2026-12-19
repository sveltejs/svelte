import { test } from '../../assert';

export default test({
	mode: ['client', 'hydrate'],
	async test_browser({ assert, page }) {
		// Let the binding write back to the input, as it would between a user's keystrokes
		const settle = () => page.evaluate(() => new Promise((resolve) => setTimeout(resolve)));

		// While an input holds partial input, its `value` is `''`. The getters return
		// `undefined` for that, which must not be written back as `''`, because that
		// discards what the user has typed so far.
		const date = page.locator('input[type="date"]');
		await date.focus();
		await page.keyboard.press('Backspace');
		await settle();
		assert.equal(await date.inputValue(), '');
		await page.keyboard.type('12');
		assert.equal((await date.inputValue()) !== '', true, 'other date segments were cleared');

		const number = page.locator('input[type="number"]');
		await number.focus();
		await page.keyboard.type('-');
		await settle();
		await page.keyboard.type('4');
		assert.equal(await number.inputValue(), '-4');

		// Setting the value to `null` from code still clears partial input
		const at = page.locator('input[type="datetime-local"]');
		await at.focus();
		await page.keyboard.press('Backspace');
		await settle();
		await page.locator('button').click();
		await settle();
		await at.focus();
		await page.keyboard.type('11');
		await settle();
		assert.equal(await at.inputValue(), '', 'partial input survived a reset to null');
	}
});
