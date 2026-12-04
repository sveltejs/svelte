import { test } from '../../assert';

export default test({
	mode: ['client', 'hydrate'],

	async test_browser({ assert, page }) {
		const checkbox = page.locator('input[type="checkbox"]');
		const text = page.locator('input:not([type])');
		const select = page.locator('select');
		const state = page.locator('p');
		const reset = page.locator('button[type="reset"]');

		async function edit() {
			await checkbox.check();
			await text.fill('hi');
			await select.selectOption('b');
		}

		async function unchanged() {
			// give a deferred reset handler time to run
			await page.waitForTimeout(50);

			assert.equal(await state.textContent(), 'true "hi" b');
			assert.equal(await checkbox.isChecked(), true);
			assert.equal(await text.inputValue(), 'hi');
			assert.equal(await select.inputValue(), 'b');
		}

		await edit();

		// a real click runs microtasks between listeners, unlike a scripted form.reset(),
		// so the cancellation has to be observed after dispatch has finished
		await reset.click();
		await unchanged();

		await page.locator('.allow').click();
		await reset.click();
		await page.waitForFunction(() => document.querySelector('p')?.textContent === 'false "" a');

		assert.equal(await checkbox.isChecked(), false);
		assert.equal(await text.inputValue(), '');
		assert.equal(await select.inputValue(), 'a');
	}
});
