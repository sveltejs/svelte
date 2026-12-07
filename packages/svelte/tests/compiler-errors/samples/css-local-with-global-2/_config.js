import { test } from '../../test';

export default test({
	error: {
		code: 'css_local_invalid_placement',
		message:
			'`:local` must be the first selector in a top-level rule and cannot be part of a compound selector',
		position: [34, 45]
	}
});
