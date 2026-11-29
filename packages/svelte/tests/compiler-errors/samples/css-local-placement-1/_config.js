import { test } from '../../test';

export default test({
	error: {
		code: 'css_local_invalid_placement',
		message: '`:local(...)` must be the only selector in a top-level rule',
		position: [69, 79]
	}
});
