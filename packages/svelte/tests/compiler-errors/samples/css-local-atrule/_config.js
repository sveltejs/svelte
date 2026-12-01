import { test } from '../../test';

export default test({
	error: {
		code: 'css_local_invalid_at_rule',
		message:
			'`:local(...)`/`:local {...}` can only be used inside `@media`, `@supports`, `@container` or `@layer` rules',
		position: [139, 153]
	}
});
