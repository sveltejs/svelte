import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		await page.waitForTimeout(150);

		const [previous, next, height, max] = await page.evaluate(async () => {
			const [last, previous, next] = document.querySelectorAll('button');
			const frame = () => new Promise(requestAnimationFrame);
			last.click();
			await frame();
			await frame();
			previous.click();
			await frame();
			const y = scrollY;
			next.click();
			await frame();

			return [y, scrollY, innerHeight, document.body.scrollHeight - innerHeight];
		});

		// once the clamped position has been reported, the next changes are applied, even if the value is the same
		assert.deepEqual([previous, next], [height, 2 * height]);

		// reporting it must not scroll back to the start of the page. The same is true if the setter
		// waits for the next frame, if a new binding reports it, or if it flushes a second one
		for (const name of ['last', 'later', 'mount', 'sync']) {
			await page.evaluate(() => scrollTo(0, 0));
			await page.waitForTimeout(150);
			await page.getByRole('button', { name }).click();
			await page.waitForTimeout(150);

			assert.equal(await page.locator('output').textContent(), '2', name);
			assert.equal(await page.evaluate(() => scrollY), max, name);
		}
	}
});
