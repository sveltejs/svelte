import { test } from '../../assert';

export default test({
	mode: ['client'],
	compileOptions: { experimental: { async: true } },
	async test({ assert, target }) {
		const [gate, second] = target.querySelectorAll('button');

		gate.click();
		// chromium queues a toggle event for the `open` write the binding makes while
		// the `then` branch is still offscreen, so give it a task to arrive
		await new Promise((resolve) => setTimeout(resolve, 50));

		second.click();
		await new Promise((resolve) => setTimeout(resolve, 50));

		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, 'second / false');
	}
});
