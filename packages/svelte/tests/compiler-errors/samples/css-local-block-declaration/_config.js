import { test } from '../../test';

export default test({
	error: {
		code: 'css_local_block_invalid_declaration',
		message: 'A top-level `:local {...}` block can only contain rules, not declarations',
		position: [84, 94]
	}
});
