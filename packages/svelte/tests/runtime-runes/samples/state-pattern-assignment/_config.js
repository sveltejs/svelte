import { test } from '../../test';

export default test({
	html: '<button>load</button><output>1</output>',

	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		button.click();
		await new Promise((resolve) => setTimeout(resolve));
		assert.htmlEqual(output.innerHTML, '2');
	}
});
