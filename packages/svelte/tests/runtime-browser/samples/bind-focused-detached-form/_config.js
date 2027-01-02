import { test } from '../../assert';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		// a form's named getter returns the `activeElement` control while it is still detached,
		// which must not be mistaken for the focused element
		const [output] = target.querySelectorAll('output');
		assert.equal(output.textContent, 'false');
	}
});
