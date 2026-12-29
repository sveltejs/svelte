import { test } from '../../test';

export default test({
	html: `<input type="file"><output>0</output>`,

	test({ assert, target }) {
		const [input] = target.querySelectorAll('input');
		assert.equal(input?.type, 'file');
	}
});
