import { test } from '../../test';

export default test({
	async: true,
	error: {
		code: 'derived_invalid_await',
		message:
			'Cannot use `await` in the destructuring pattern of a derived declaration. Move the `await` into the derived expression instead'
	}
});
