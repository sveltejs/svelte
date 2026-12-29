import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		const [form] = target.querySelectorAll('form');
		const [section] = target.querySelectorAll('section');
		const [output] = target.querySelectorAll('output');

		// `form.scrollTop` is the input
		const offset = () => form.getBoundingClientRect().top - section.getBoundingClientRect().top;
		assert.equal(offset(), 40);
		assert.equal(output.textContent, '40');

		const scrolled = new Promise((fulfil) =>
			form.addEventListener('scroll', fulfil, { once: true })
		);
		form.scrollBy(0, 30);
		await scrolled;
		flushSync();
		assert.equal(output.textContent, '70');
		assert.equal(new FormData(form).get('scrollTop'), '70');
	}
});
