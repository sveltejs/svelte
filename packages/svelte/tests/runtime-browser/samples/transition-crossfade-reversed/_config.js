import { flushSync } from 'svelte';
import { test } from '../../assert';

/** @param {Element} element */
function get_rect(element) {
	const { left, top, width, height } = element.getBoundingClientRect();
	return [left, top, width, height].map((value) => Math.round(value));
}

/** @param {Element} element */
function get_transitions(element) {
	return element.getAnimations().filter((a) => a.effect?.getTiming().duration === 100);
}

export default test({
	async test({ assert, target, waitUntil }) {
		const button = target.querySelector('button');
		const [from] = target.querySelectorAll('.from');
		const expected = get_rect(from);

		button?.click();
		flushSync();

		const [to] = target.querySelectorAll('.to');
		await waitUntil(() => get_transitions(to).length === 1);

		const [intro] = get_transitions(to);
		intro.pause();
		intro.currentTime = 50;

		// reverse direction while the intro is still running
		button?.click();
		flushSync();
		await waitUntil(() => get_transitions(to).length === 2);

		const [outro] = get_transitions(to).filter((a) => a !== intro);
		outro.pause();

		// the intro's styles no longer apply once it finishes, which
		// should not affect where the outro takes the element
		intro.finish();
		await waitUntil(() => get_transitions(to).length === 1);

		outro.currentTime = 99.99;
		assert.deepEqual(get_rect(to), expected);
	}
});
