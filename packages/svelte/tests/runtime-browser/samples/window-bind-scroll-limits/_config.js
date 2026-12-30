import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		/** @param {string} name */
		async function click(name) {
			await page.evaluate(() => {
				document.documentElement.removeAttribute('style');
				scrollTo(0, 0);
			});
			// changes while scrolling are ignored
			await page.waitForTimeout(200);
			await page.getByRole('button', { name }).click();
			await page.waitForTimeout(500);

			return page.evaluate(() => ({
				y: Number(document.querySelector('output')?.textContent),
				scrollY,
				max: document.documentElement.scrollHeight - innerHeight
			}));
		}

		// mounting another binding during a scroll doesn't interrupt the pause
		const scroll = await click('scroll');
		assert.deepEqual([scroll.y, scroll.scrollY], [310, 300]);

		// mounting another binding doesn't discard a change
		const mount = await click('mount');
		assert.deepEqual([mount.y, mount.scrollY], [500, 500]);

		// snap points along the way don't stop the scroll
		const snap = await click('snap');
		assert.deepEqual([snap.y, snap.scrollY], [1800, 1800]);

		// a value that is out of bounds doesn't block later changes
		const follow = await click('follow');
		assert.deepEqual([follow.y, follow.scrollY], [follow.max, follow.max]);
	}
});
