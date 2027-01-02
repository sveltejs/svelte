import { test } from '../../assert';

export default test({
	compileOptions: {
		experimental: {
			async: true
		}
	},

	async test_browser({ assert, page }) {
		/**
		 * @param {string} name
		 * @param {number} ms
		 */
		async function click(name, ms) {
			await page.getByRole('button', { name }).click();
			await page.waitForTimeout(ms);
		}

		const page_and_position = async () => [
			await page.locator('output').textContent(),
			await page.evaluate(() => scrollY)
		];

		const [height, max] = await page.evaluate(() => [
			innerHeight,
			document.documentElement.scrollHeight - innerHeight
		]);

		await page.locator('output').waitFor();
		await page.waitForTimeout(150);

		// The page that was scrolled to is only known after a while. That must not scroll back to its start
		await click('last', 700);
		assert.deepEqual(await page_and_position(), ['2', max]);

		await click('first', 200);
		assert.deepEqual(await page_and_position(), ['0', 0]);

		// A newer change is applied, even if it is ready before the page that was scrolled to
		await click('last', 200);
		await click('second', 500);
		assert.deepEqual(await page_and_position(), ['1', height]);

		// A change that was made earlier, but is applied later, isn't undone
		await click('third', 20);
		await click('second', 600);
		assert.deepEqual(await page_and_position(), ['1', height]);

		// The same goes for a scroll, which leads to the middle of a page
		await click('third', 20);
		await page.evaluate(() => scrollTo(0, innerHeight + 100));
		await page.waitForTimeout(700);
		assert.deepEqual(await page_and_position(), ['1', height + 100]);

		// If a change is applied before the page that was scrolled to, the value is the page that it led to
		await click('first', 200);
		await click('second', 20);
		await page.evaluate(() => scrollTo(0, 2 * innerHeight + 100));
		await page.waitForTimeout(700);
		assert.deepEqual(await page_and_position(), ['1', height]);
	}
});
