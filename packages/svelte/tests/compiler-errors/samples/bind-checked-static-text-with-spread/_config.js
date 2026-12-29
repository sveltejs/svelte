import { test } from '../../test';

export default test({
	error: {
		code: 'bind_invalid_target',
		message: '`bind:checked` can only be used with `<input type="checkbox">`'
	}
});
