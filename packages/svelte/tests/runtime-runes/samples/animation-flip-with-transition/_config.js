import { flushSync } from 'svelte';
import { ok, test } from '../../test';

/**
 * Simulates layout + `transform: scale(...)` + `translate` on a 200x24 list item in jsdom.
 * @param {HTMLElement} el
 */
function mock_item_geometry(el) {
	Object.defineProperties(el, {
		clientWidth: { value: 200, configurable: true },
		clientHeight: { value: 24, configurable: true },
		offsetWidth: { value: 200, configurable: true },
		offsetHeight: { value: 24, configurable: true }
	});

	// @ts-expect-error
	el.getBoundingClientRect = function () {
		// @ts-expect-error
		const index = [...this.parentNode.children].indexOf(this);
		const match = this.style.transform.match(/scale\(([^)]+)\)/);
		const s = match ? parseFloat(match[1]) : 1;
		const width = 200 * s;
		const height = 24 * s;
		const cx = 100;
		const cy = index * 24 + 12;

		return {
			left: cx - width / 2,
			right: cx + width / 2,
			top: cy - height / 2,
			bottom: cy + height / 2,
			width,
			height
		};
	};
}

export default test({
	async test({ assert, raf, target }) {
		const [add, swap] = target.querySelectorAll('button');
		const [list] = target.querySelectorAll('.list');

		// Mock initial item
		mock_item_geometry(/** @type {HTMLElement} */ (list.children[0]));

		// 1. Insert Item 1 with an active `in:scale={{ duration: 400 }}`
		flushSync(() => add.click());
		const item1 = /** @type {HTMLElement} */ (list.children[0]);
		mock_item_geometry(item1);

		// Flush microtask (creates delay=0 dummy) and start the scale animation
		await Promise.resolve();
		raf.tick(0);

		// Advance partway through `in:scale` (cubicOut at t=50/400 => scale ≈ 0.33)
		raf.tick(50);
		const scale_match_before = item1.style.transform.match(/scale\(([^)]+)\)/);
		ok(scale_match_before);
		const scale_before = parseFloat(scale_match_before[1]);
		assert.ok(scale_before > 0.2 && scale_before < 0.5);

		// 2. Prepend Item 2 while Item 1 is mid-scale, triggering `animate:flip`
		flushSync(() => add.click());
		mock_item_geometry(/** @type {HTMLElement} */ (list.children[0]));

		// Flush `each` apply() microtask + `animate` dummy microtask, then tick to start FLIP
		await Promise.resolve();
		await Promise.resolve();
		raf.tick(50);

		// Both `in:scale` and `animate:flip` should be running concurrently
		assert.equal(item1.getAnimations().length, 2);
		assert.equal(item1.style.translate, '0px -24px');

		// 3. Advance to t=250: `in:scale` must keep progressing (NOT frozen at scale_before)
		raf.tick(250);
		const scale_match_mid = item1.style.transform.match(/scale\(([^)]+)\)/);
		ok(scale_match_mid);
		const scale_mid = parseFloat(scale_match_mid[1]);
		assert.ok(
			scale_mid > 0.8,
			`Expected in:scale to keep progressing while FLIP runs, got scale(${scale_mid})`
		);
		assert.ok(
			item1.style.translate && item1.style.translate !== '0px -24px',
			`Expected translate to progress, got ${item1.style.translate}`
		);

		// 4. Advance to t=450: `in:scale` has finished, FLIP is still smoothly finishing (~588ms)
		raf.tick(450);
		assert.equal(item1.style.transform, '');
		assert.equal(item1.getAnimations().length, 1);

		// 5. Advance to t=650 (600ms after FLIP started): FLIP must have finished
		// (an unfixed FLIP inflated by 1/0.33 would have duration ~1020ms and still be running)
		raf.tick(650);
		assert.equal(item1.getAnimations().length, 0);

		// 6. Verify FLIP inside a rotated + scaled + zoomed ancestor
		const [transformed] = target.querySelectorAll('.transformed');
		const [t0, t1] = /** @type {NodeListOf<HTMLElement>} */ (
			transformed.querySelectorAll('.transformed-item')
		);
		for (const el of [t0, t1]) {
			Object.defineProperties(el, {
				clientWidth: { value: 200, configurable: true },
				clientHeight: { value: 24, configurable: true },
				offsetWidth: { value: 200, configurable: true },
				offsetHeight: { value: 24, configurable: true },
				currentCSSZoom: { value: 2, configurable: true }
			});
			// Under rotate(90deg) scale(0.5) zoom(2), local (dx, dy) = (0, 24) maps to viewport (-24, 0)
			// @ts-expect-error
			el.getBoundingClientRect = function () {
				// @ts-expect-error
				const index = [...this.parentNode.children].indexOf(this);
				const left = 200 - index * 24;
				return { left, right: left + 24, top: 200, bottom: 400, width: 24, height: 200 };
			};
		}

		flushSync(() => swap.click());
		await Promise.resolve();
		await Promise.resolve();
		raf.tick(650);

		// Local displacement is (0, -24) so translate starts at 0px -24px (not -24px 0px)
		assert.equal(t0.style.translate, '0px -24px');

		raf.tick(1300);
		assert.equal(t0.getAnimations().length, 0);
	}
});
