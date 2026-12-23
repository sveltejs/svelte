import { test } from '../../test';

export default test({
	async: true,
	error: {
		code: 'block_invalid_await',
		message: 'Cannot use `await` in a block binding pattern'
	}
});
