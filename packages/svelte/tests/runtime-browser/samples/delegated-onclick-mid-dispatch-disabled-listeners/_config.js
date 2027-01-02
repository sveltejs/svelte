import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		/** @type {Record<string, string | null>} */
		const actual = {};
		for (const name of ['capture', 'raw', 'descendant', 'flush']) {
			await page.locator('#' + name + ' span').click();
			actual[name] = await page.locator('#' + name + '-count').textContent();
			assert.equal(await page.locator('#' + name).isDisabled(), true);
		}
		await page.locator('input').click();
		actual.fieldset = await page.locator('#fieldset-count').textContent();
		await page.locator('#disabled span').dispatchEvent('click');
		actual.disabled = await page.locator('#disabled-count').textContent();
		for (const name of ['order', 'stop-capture', 'stop-bubble']) {
			await page.locator('#' + name + ' span').click();
			actual[name] = await page.locator('#' + name + '-count').textContent();
		}
		await page.evaluate(() => {
			const button = document.querySelector('#reused');
			if (!(button instanceof HTMLButtonElement)) throw new Error('Missing button');
			const span = button.querySelector('span');
			if (!span) throw new Error('Missing span');
			const event = new MouseEvent('click', { bubbles: true });
			span.dispatchEvent(event);
			button.disabled = true;
			span.dispatchEvent(event);
		});
		actual.reused = await page.locator('#reused-count').textContent();

		assert.deepEqual(
			actual,
			{
				capture: '1:1',
				raw: '1:1',
				descendant: '1:1',
				flush: '1:1',
				fieldset: '1',
				disabled: '0',
				order: 'outer capture,button capture,span bubble,button bubble,outer bubble',
				'stop-capture': '1:0',
				'stop-bubble': '1:0',
				reused: '1'
			},
			'Observed: ' + JSON.stringify(actual)
		);
	}
});
