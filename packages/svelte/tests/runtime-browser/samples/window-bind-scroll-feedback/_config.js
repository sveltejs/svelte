import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		await page.waitForTimeout(150);

		const positions = await page.evaluate(async () => {
			const [last, previous] = document.querySelectorAll('button');
			const frame = () => new Promise(requestAnimationFrame);
			last.click();
			await frame();
			await frame();

			// Reporting the clamped position must not scroll back to the start of the page.
			const bottom = scrollY;
			const index = document.querySelector('output')?.textContent;
			previous.click();
			await frame();

			return { bottom, index, max: document.body.scrollHeight - innerHeight, scrollY, innerHeight };
		});

		assert.equal(positions.index, '2');
		assert.equal(positions.bottom, positions.max);
		assert.equal(positions.scrollY, positions.innerHeight);
	}
});
