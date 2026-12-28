import { test } from '../../test';

export default test({
	async: true,
	error: {
		code: 'constant_assignment',
		message: 'Cannot assign to constant'
	}
});
