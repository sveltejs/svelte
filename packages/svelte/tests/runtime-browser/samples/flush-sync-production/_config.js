import { test } from '../../assert';

export default test({
	compileOptions: { dev: false },
	before_test() {
		console.warn = () => {
			throw new Error('Unexpected production warning');
		};
	},
	test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '0');
		const [button] = target.querySelectorAll('button');
		button.click();
		assert.htmlEqual(output.innerHTML, '1');
	}
});
