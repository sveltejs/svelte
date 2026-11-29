import { test } from '../../test';

export default test({
	error: {
		code: 'css_local_invalid_selector',
		message: '`:local(...)` must contain exactly one selector',
		position: [65, 71]
	}
});
