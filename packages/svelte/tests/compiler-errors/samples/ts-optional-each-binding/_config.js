import { test } from '../../test';

export default test({
	error: {
		code: 'js_parse_error',
		message: 'A binding element cannot be optional',
		position: [43, 43]
	}
});
