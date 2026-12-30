import { flip } from '../../../../src/animate/index.js';
import { flushSync } from 'svelte';
import { assert_ok, test } from '../../assert';

export default test({
	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [item] = target.querySelectorAll('[data-item="1"]');

		/**
		 * @param {number} actual
		 * @param {number} expected
		 */
		function close(actual, expected) {
			assert_ok(Math.abs(actual - expected) < 0.01);
		}

		// An axis-aligned line has zero height. Text can have nonzero client dimensions.
		const [svg] = target.querySelectorAll('svg');
		for (const tag of ['line', 'text']) {
			const graphic = document.createElementNS('http://www.w3.org/2000/svg', tag);
			if (tag === 'line') graphic.setAttribute('x2', '20');
			else graphic.textContent = 'Label';
			svg.append(graphic);
			const to = graphic.getBoundingClientRect();
			const from = new DOMRect(to.x, to.y + 20, to.width, to.height);
			const config = flip(graphic, { from, to }, { duration: (d) => d });
			assert.equal(config.duration, 20);
			assert_ok(config.css);
			assert_ok(config.css(0, 1).includes('translate(0px, 10px)'));
			graphic.remove();
		}

		const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
		svg.append(rect);
		// A concurrent fly transition owns transform. FLIP must compose with it.
		const intro = rect.animate([{ transform: 'translateX(12px)' }, { transform: 'none' }], 1000);
		intro.pause();
		intro.currentTime = 200;
		const offset = flip(rect, {
			from: new DOMRect(20, 0, 9.99993896, 10),
			to: new DOMRect(40, 0, 10, 10)
		});
		assert_ok(offset.css);
		assert.equal(offset.css(0, 1), 'translate: -10px 0px;');
		intro.cancel();
		rect.remove();

		for (let i = 0; i < 2; i++) {
			const before = item.getBoundingClientRect();
			button.click();
			flushSync();
			await new Promise(requestAnimationFrame);
			await new Promise(requestAnimationFrame);

			assert.equal(target.querySelector('[data-item="1"]'), item);
			const animation = item.getAnimations().find((a) => {
				const duration = a.effect?.getTiming().duration;
				return typeof duration === 'number' && Number.isFinite(duration) && duration > 0;
			});
			assert_ok(animation);
			const duration = animation.effect?.getTiming().duration;
			assert_ok(typeof duration === 'number' && Number.isFinite(duration) && duration > 0);
			animation.pause();
			animation.currentTime = 0;
			const start = item.getBoundingClientRect();
			close(start.left, before.left);
			close(start.top, before.top);
			close(start.width, before.width);
			close(start.height, before.height);

			animation.currentTime = duration / 2;
			const middle = item.getBoundingClientRect();
			animation.currentTime = duration;
			const end = item.getBoundingClientRect();
			assert_ok(Math.abs(end.top - before.top) > 1);
			assert_ok(middle.top > Math.min(before.top, end.top));
			assert_ok(middle.top < Math.max(before.top, end.top));
			animation.cancel();
			const final = item.getBoundingClientRect();
			close(end.left, final.left);
			close(end.top, final.top);
		}
	}
});
