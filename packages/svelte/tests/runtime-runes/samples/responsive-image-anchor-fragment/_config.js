import { test } from '../../test';

export default test({
	mode: ['client'],

	test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, 'false:true');
	}
});
