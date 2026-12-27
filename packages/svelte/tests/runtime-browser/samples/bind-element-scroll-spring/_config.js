import { test } from '../../assert';

export default test({
	async test({ assert, target, waitUntil }) {
		const [div] = target.querySelectorAll('div');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		div.scrollLeft = 90;
		await new Promise((resolve) => div.addEventListener('scroll', resolve, { once: true }));
		assert.equal(output.textContent, '90');

		// The spring can take over immediately without its own scroll events changing its target
		await new Promise(requestAnimationFrame);
		button.click();
		await waitUntil(() => output.textContent === '500', 3000);
		assert.equal(output.textContent, '500');
		assert.equal(div.scrollLeft, 500);
	}
});
