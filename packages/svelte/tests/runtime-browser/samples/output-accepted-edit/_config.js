import { test } from '../../assert';

export default test({
	mode: ['client', 'hydrate'],
	async test_browser({ assert, page }) {
		const output = page.locator('output');
		const end = () => output.evaluate((el) => getSelection()?.collapse(el, el.childNodes.length));
		await end();
		await output.press('2');
		assert.equal(await output.textContent(), '12');
		assert.equal(await page.evaluate(() => getSelection()?.anchorOffset), 2);

		const clear = page.getByRole('button');
		await clear.click();
		assert.equal(await output.textContent(), '0');

		// The handler can also transform an edit rather than echo it.
		await end();
		await output.press('b');
		assert.equal(await output.textContent(), '0B');
		await output.press('c');
		assert.equal(await output.textContent(), '0BC');
		await clear.click();
		assert.equal(await output.textContent(), '0');

		// Firefox can replace the text node when typing over a selection.
		await output.evaluate((el) => {
			el.textContent = '3';
			el.dispatchEvent(new InputEvent('input', { bubbles: true }));
		});
		await clear.click();
		assert.equal(await output.textContent(), '0');

		// A second line isn't part of the original text node.
		await end();
		await output.press('Enter');
		await output.press('9');
		assert.equal(await output.textContent(), '09');
	}
});
