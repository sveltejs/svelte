import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		/** @param {string} name */
		async function click(name) {
			await page.evaluate(() => {
				document.documentElement.removeAttribute('style');
				scrollTo({ top: 0, behavior: 'instant' });
			});
			// changes while scrolling are ignored
			await page.waitForTimeout(200);
			await page.getByRole('button', { name }).click();
			await page.waitForTimeout(1500);

			return page.evaluate(() => ({
				y: Number(document.querySelector('output')?.textContent),
				scrollY,
				max: document.documentElement.scrollHeight - innerHeight
			}));
		}

		// snap points along the way don't stop the scroll
		const snap = await click('snap');
		assert.deepEqual([snap.y, snap.scrollY], [1800, 1800]);

		// smooth scrolling doesn't block later changes
		const smooth = await click('smooth');
		assert.deepEqual([smooth.y, smooth.scrollY], [500, 500]);

		// a setter that changes the value doesn't stop a smooth scroll
		const glide = await click('glide');
		assert.deepEqual([glide.y, glide.scrollY], [2000, 2000]);

		// nor does one smooth scroll replacing another block later changes
		const reverse = await click('reverse');
		assert.deepEqual([reverse.y, reverse.scrollY], [200, 200]);

		// the binding doesn't undo a scroll that something else caused
		const jump = await click('jump');
		assert.deepEqual([jump.y, jump.scrollY], [1000, 1000]);

		// a value that is out of bounds doesn't block later changes
		const follow = await click('follow');
		assert.equal(follow.scrollY, follow.max);
	}
});
