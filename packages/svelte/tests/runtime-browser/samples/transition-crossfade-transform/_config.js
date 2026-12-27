import { flushSync } from 'svelte';
import { test } from '../../assert';

/** @param {Element} element */
function get_rect(element) {
	const { left, top, width, height } = element.getBoundingClientRect();
	return [left, top, width, height];
}

/**
 * @param {Element} element
 * @returns {Promise<Animation>}
 */
function get_transition(element) {
	return new Promise((resolve, reject) => {
		const start = performance.now();

		function check() {
			const animation = element.getAnimations().find((a) => a.effect?.getTiming().duration === 100);

			if (animation) {
				resolve(animation);
			} else if (performance.now() - start > 2000) {
				reject(new Error('timed out waiting for the transition to start'));
			} else {
				requestAnimationFrame(check);
			}
		}

		check();
	});
}

export default test({
	async test({ assert, target }) {
		const button = target.querySelector('button');
		const from = [...target.querySelectorAll('.from')].map(get_rect);

		button?.click();
		flushSync();

		const elements = [...target.querySelectorAll('.to')];
		assert.equal(elements.length, from.length);

		const animations = await Promise.all(elements.map(get_transition));

		// without a `fill`, a finished animation leaves elements in their resting position
		const to = elements.map((element, i) => {
			animations[i].pause();
			animations[i].effect?.updateTiming({ fill: 'none' });
			animations[i].currentTime = 100;

			const rect = get_rect(element);
			animations[i].effect?.updateTiming({ fill: 'both' });

			return rect;
		});

		// elements should start where their counterparts were, move in
		// a straight line, and finish in their resting position
		for (const t of [0, 0.5, 1]) {
			elements.forEach((element, i) => {
				animations[i].currentTime = t * 100;

				const actual = get_rect(element);
				const expected = from[i].map((value, j) => value + (to[i][j] - value) * t);

				assert.equal(
					actual.every((value, j) => Math.abs(value - expected[j]) < 0.1),
					true,
					`${element.getAttribute('style')}\nat ${t}: expected ${expected}, got ${actual}`
				);
			});
		}
	}
});
