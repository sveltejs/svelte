import { flushSync } from 'svelte';
import { test } from '../../assert';

let hydrating = false;

export default test({
	before_test() {
		// Simulate scrolling before hydration
		const div = document.querySelector('div');
		hydrating = !!div;
		div?.scrollTo(30, 120);
	},

	async test({ assert, target, waitUntil }) {
		const [div, short] = target.querySelectorAll('div');
		const [output] = target.querySelectorAll('output');

		assert.equal(div.scrollTop, hydrating ? 120 : 80);
		assert.equal(div.scrollLeft, hydrating ? 30 : 0);
		assert.equal(output.textContent, `${div.scrollLeft}, ${div.scrollTop}`);

		div.scrollTo(40, 300);
		await new Promise((resolve) => div.addEventListener('scroll', resolve, { once: true }));
		assert.equal(output.textContent, '40, 300');

		// The shorter pane must not feed its clamped position back into the binding
		await new Promise(requestAnimationFrame);
		assert.equal(short.scrollTop, 100);
		assert.equal(div.scrollTop, 300);

		// Writing the unchanged scrollLeft would cancel the browser's smooth scroll
		div.scrollTo({ top: 1500, behavior: 'smooth' });
		await waitUntil(() => output.textContent === '40, 1500', 3000);
		assert.equal(div.scrollTop, 1500);
		assert.equal(output.textContent, '40, 1500');

		// Clearing both axes leaves the element alone and allows retrying a clamped value
		const [clear, retry] = target.querySelectorAll('button');
		flushSync(() => clear.click());
		assert.equal(div.scrollLeft, 40);
		assert.equal(div.scrollTop, 1500);

		const [content] = short.querySelectorAll('section');
		content.style.height = '2000px';
		flushSync(() => retry.click());
		assert.equal(short.scrollTop, 1500);
	}
});
