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
			graphic.style.cssText = config.css(0, 1);
			close(graphic.getBoundingClientRect().top, from.top);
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
		rect.style.translate = '0px 25px';
		const positioned = flip(rect, {
			from: new DOMRect(0, 0, 20, 20),
			to: new DOMRect(0, 50, 20, 20)
		});
		assert_ok(positioned.css);
		rect.style.cssText = positioned.css(0, 1);
		const left = rect.getBoundingClientRect().left;
		intro.currentTime = 800;
		assert_ok(rect.getBoundingClientRect().left < left);
		intro.cancel();
		rect.remove();

		// The row contributes the vertical displacement, the cell only the horizontal one.
		const row = document.createElementNS('http://www.w3.org/2000/svg', 'g');
		svg.append(row);
		row.append(rect);
		rect.style.cssText = '';
		rect.setAttribute('width', '10');
		rect.setAttribute('height', '10');
		const origin = rect.getBoundingClientRect();
		row.setAttribute('transform', 'translate(0 40)');
		rect.setAttribute('x', '40');
		const cell = flip(rect, { from: origin, to: rect.getBoundingClientRect() });
		const group = flip(row, {
			from: new DOMRect(origin.left, origin.top, 20, 20),
			to: new DOMRect(origin.left, origin.top + 80, 20, 20)
		});
		assert_ok(group.css && cell.css);
		row.style.cssText = group.css(0, 1);
		rect.style.cssText = cell.css(0, 1);
		close(rect.getBoundingClientRect().left, origin.left);
		close(rect.getBoundingClientRect().top, origin.top);

		// A second synchronous update moves only the cell, before native microtasks run.
		flushSync();
		row.style.cssText = '';
		rect.style.cssText = '';
		const previous = rect.getBoundingClientRect();
		rect.setAttribute('x', '60');
		const next = flushSync(() => flip(rect, { from: previous, to: rect.getBoundingClientRect() }));
		assert_ok(next.css);
		rect.style.cssText = next.css(0, 1);
		close(rect.getBoundingClientRect().left, previous.left);
		close(rect.getBoundingClientRect().top, previous.top);
		row.remove();

		const chart = /** @type {SVGSVGElement} */ (svg.cloneNode(false));
		chart.setAttribute('viewBox', '2000 0 100 100');
		svg.after(chart);
		chart.append(rect);
		rect.style.cssText = '';
		rect.setAttribute('x', '2020.1');
		const start_rect = rect.getBoundingClientRect();
		rect.setAttribute('x', '2040.1');
		const bar = flip(rect, { from: start_rect, to: rect.getBoundingClientRect() });
		assert_ok(bar.css);
		rect.style.cssText = bar.css(0, 1);
		close(rect.getBoundingClientRect().left, start_rect.left);
		chart.remove();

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
