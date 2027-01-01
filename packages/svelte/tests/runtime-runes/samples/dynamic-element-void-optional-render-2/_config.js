import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},
	mode: ['server', 'async-server'],
	html: '<input> <input>',
	test_ssr({ assert, warnings }) {
		assert.deepEqual(warnings, []);
	}
});
