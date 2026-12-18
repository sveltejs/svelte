import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const input = target.querySelector('input');
		const div = target.querySelector('div');
		if (!input || !div) throw new Error('expected elements to exist');

		div.dispatchEvent(new Event('reset', { bubbles: true }));
		await Promise.resolve();
		await new Promise((resolve) => setTimeout(resolve, 0));

		assert.equal(input.value, 'hello');
	}
});
