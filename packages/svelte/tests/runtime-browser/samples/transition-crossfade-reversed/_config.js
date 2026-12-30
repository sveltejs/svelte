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
		const expected = [...target.querySelectorAll('.from')].map(get_rect);

		button?.click();
		flushSync();

		const elements = [...target.querySelectorAll('.to')];
		assert.equal(elements.length, expected.length);
		await waitUntil(() => elements.every((element) => get_transitions(element).length === 1));

		const intros = elements.map((element) => {
			const [intro] = get_transitions(element);
			intro.pause();
			intro.currentTime = 50;
			return intro;
		});

		// reverse direction while the intro is still running
		button?.click();
		flushSync();
		await waitUntil(() => elements.every((element) => get_transitions(element).length === 2));

		const outros = elements.map((element, i) => {
			const [outro] = get_transitions(element).filter((animation) => animation !== intros[i]);
			outro.pause();
			outro.currentTime = 50;
			return outro;
		});
		const halfway = elements.map(get_rect);

		// the intro's styles no longer apply once it finishes, which
		// should not affect where the outro takes the element
		intros.forEach((intro) => intro.finish());
		await waitUntil(() => elements.every((element) => get_transitions(element).length === 1));
		assert.deepEqual(elements.map(get_rect), halfway);

		outros.forEach((outro) => (outro.currentTime = 99.99));
		assert.deepEqual(elements.map(get_rect), expected);
	}
});
