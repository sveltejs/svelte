import { test } from '../../test';

export default test({
	error: {
		code: 'for_loop_invalid_assignment',
		message:
			'`for...of` and `for...in` loops must declare a variable. Move the assignment into the loop body',
		position: [67, 80]
	}
});
