import { test } from '../../assert';

export default test({
	async test({ assert, target, waitUntil }) {
		const inputs = Array.from(target.querySelectorAll('input'));

		// without a `min`, the default is the step base, so changing it can make the value invalid
		await waitUntil(() => inputs.every((input) => input.value === '6'));
		assert.equal(inputs.map((input) => input.value).join(), '6,6,6,6');
		assert.equal(target.querySelector('form')?.checkValidity(), true);
	}
});
