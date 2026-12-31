import { test } from '../../test';

export default test({
	compileOptions: { dev: true },
	error: 'invalid_snippet\n',
	test_ssr({ assert }) {
		assert.fail('Expected rendering to throw');
	}
});
