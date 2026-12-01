import { test } from '../../test';

export default test({
	error: {
		code: 'css_local_invalid_placement',
		message:
			'`:local(...)`/`:local {...}` must be the first selector in a top-level rule and cannot be combined with others',
		position: [71, 81]
	}
});
