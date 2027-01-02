import { test } from '../../test';

export default test({
	error: {
		code: 'bind_invalid_value',
		message: 'Can only bind to state or props',
		position: [32, 42]
	}
});
