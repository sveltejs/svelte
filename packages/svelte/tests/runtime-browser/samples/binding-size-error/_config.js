import { test } from '../../assert';

export default test({
	async test({ assert, target, window, waitUntil }) {
		let message = '';
		window.addEventListener('error', (event) => {
			event.preventDefault();
			message = event.error.message;
		});

		const [output] = target.querySelectorAll('output');
		await waitUntil(() => message !== '');
		assert.equal(message, 'draw failed');
		assert.equal(output.textContent, '100');
	}
});
