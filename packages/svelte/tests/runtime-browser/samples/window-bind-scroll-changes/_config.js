import { test } from '../../assert';

export default test({
	async test_browser({ assert, page }) {
		/** @type {string[]} */
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));

		/**
		 * @param {string} name
		 * @param {string} position
		 * @param {string} value
		 * @param {number} ms
		 */
		async function check(name, position, value = position, ms = 400) {
			await page.getByRole('button', { name, exact: true }).click();
			await page.waitForTimeout(ms);

			const [actual, output, max] = await page.evaluate(() => [
				`${scrollX} ${scrollY}`,
				document.querySelector('output')?.textContent,
				document.documentElement.scrollHeight - innerHeight
			]);

			assert.equal(actual, position.replace('max', String(max)), name);
			assert.equal(output, value.replace('max', String(max)), name);
		}

		async function reset() {
			await page.evaluate(() => {
				document.documentElement.removeAttribute('style');
				scrollTo({ left: 0, top: 0, behavior: 'instant' });
			});
			// changes while scrolling, or right after mounting, are ignored
			await page.waitForTimeout(150);
		}

		await page.waitForTimeout(150);
		assert.equal(await page.evaluate(() => scrollY), 0);

		// every change is applied, not just the first one
		await reset();
		await check('consecutive', '50 0');
		await check('animate', '50 500');

		// a value that is out of bounds is corrected, even if only the other axis, or an earlier change, scrolled
		await reset();
		await check('corner', '100 0');
		await check('bottom', '100 max');
		await check('clear', '150 max');
		await check('follow', '150 max');
		await check('invalid', '150 0');

		// a change doesn't interrupt a scroll that it responds to
		await reset();
		await check('respond', '0 1000', '0 1100');

		// a change to one axis doesn't interrupt a scroll of the other, but can be made again afterwards
		await reset();
		await check('interrupt', '0 1000', '0 1000', 1000);
		await check('retry', '300 1000');

		// mounting another binding neither ends the pause during a scroll, nor discards a change
		await reset();
		await check('scroll', '0 300', '0 310');
		await reset();
		await check('top_and_mount', '0 500');

		// snap points don't stop the scroll, and a smooth scroll isn't cut off by a change to the other axis
		await reset();
		await check('snap', '0 1800');
		await reset();
		await check('smooth', '1000 0', '1000 0', 1000);
		await reset();
		await check('smooth_twice', '0 100', '0 100');

		// a setter can remove its component, or change the other axis
		await reset();
		await check('remove', '0 700');
		await reset();
		await check('write_then_mount', '100 500');
		assert.deepEqual(errors, []);
	}
});
