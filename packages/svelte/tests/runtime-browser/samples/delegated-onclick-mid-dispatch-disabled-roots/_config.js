import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		await page.locator('#mount').click();
		assert.equal(await page.locator('#listener-count').textContent(), '1:0:0');

		// Outer capture disables before the nested root's own capture listener.
		await page.locator('#one span').click();
		assert.equal(await page.locator('#one-count').textContent(), '1');
		assert.equal(await page.locator('#outer-count').textContent(), '1');

		await page.locator('#unmount-first').click();
		assert.equal(await page.locator('#listener-count').textContent(), '1:0:0');
		await page.locator('#two span').click();
		assert.equal(await page.locator('#two-count').textContent(), '1');
		assert.equal(await page.locator('#outer-count').textContent(), '2');
		await page.locator('#unmount-second').click();
		assert.equal(await page.locator('#listener-count').textContent(), '1:1:0');

		await page.locator('#mount-shadows').click();
		await page.evaluate(() => {
			const span = document.querySelector('#shadow')?.shadowRoot?.querySelector('span');
			if (!span) throw new Error('Missing shadow span');
			span.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		});
		assert.equal(await page.locator('#shadow-inner-count').textContent(), '1');
		assert.equal(await page.locator('#shadow-outer-count').textContent(), '0');

		await page.locator('#fire-closed').click();
		assert.equal(await page.locator('#closed-count').textContent(), '1');
		assert.equal(await page.locator('#shadow-outer-count').textContent(), '1');

		// Named form controls can shadow native listener methods. Use the same
		// form root for both initial click capture and a later delegated keydown.
		await page.locator('#mount-named').click();
		await page.locator('#named span').click();
		assert.equal(await page.locator('#named-count').textContent(), '1');

		await page.locator('#activate-dynamic').click();
		await page.evaluate(() => {
			const span = document.querySelector('#dynamic span');
			if (!span) throw new Error('Missing dynamic span');
			span.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
		});
		assert.equal(await page.locator('#dynamic-count').textContent(), '1:1');
		await page.locator('#unmount-named').click();
		assert.equal(await page.locator('#named').count(), 0);
	}
});
