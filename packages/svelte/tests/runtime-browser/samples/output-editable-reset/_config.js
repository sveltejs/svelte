import { test } from '../../assert';

export default test({
	mode: ['client', 'hydrate'],
	async test_browser({ assert, page }) {
		const output = page.locator('output');
		const add = page.getByRole('button', { name: 'Add' });
		const reset = page.getByRole('button', { name: 'Reset' });
		const prepare = () =>
			output.evaluate((element) => {
				const out = /** @type {HTMLOutputElement} */ (element);
				out.contentEditable = 'true';
				out.value = out.value;
				out.defaultValue = '';
			});

		// The output can become editable without its expression running again.
		await prepare();
		await reset.click();
		assert.equal(await output.textContent(), '');

		await add.click();
		assert.equal(await output.textContent(), '2');

		// Assigning the same value can also replace the text node in WebKit.
		await prepare();
		await add.click();
		assert.equal(await output.textContent(), '3');

		await output.evaluate((element) => {
			/** @type {Text} */ (element.firstChild).data = 'edited';
		});
		await add.click();
		assert.equal(await output.textContent(), 'edited');

		await output.evaluate((element) => {
			document.addEventListener(
				'reset',
				(event) => {
					event.preventDefault();
					element.replaceChildren();
				},
				{ once: true }
			);
		});
		await reset.click();
		await add.click();
		assert.equal(await output.textContent(), '');
	}
});
