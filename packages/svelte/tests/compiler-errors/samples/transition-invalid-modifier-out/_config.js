import { test } from '../../test';

export default test({
	error: {
		code: 'transition_invalid_modifier',
		message: 'Invalid transition modifier `banana`. Valid modifiers are `local` and `global`'
	}
});
