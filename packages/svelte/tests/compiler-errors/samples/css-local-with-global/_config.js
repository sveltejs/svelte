import { test } from '../../test';

export default test({
	error: {
		code: 'css_local_invalid_global_placement',
		message: '`:global` cannot be used inside `:local`',
		position: [33, 45]
	}
});
