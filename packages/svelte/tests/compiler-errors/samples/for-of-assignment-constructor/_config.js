import { test } from '../../test';

export default test({
	error: {
		code: 'for_loop_invalid_assignment',
		message:
			'Cannot assign to reactive variables in `for...of` or `for...in` loop heads. Move the assignment into the loop body',
		position: [85, 99]
	}
});
