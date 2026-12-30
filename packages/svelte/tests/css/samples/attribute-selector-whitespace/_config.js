import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 455,
				column: 19,
				line: 18
			},
			message: 'Unused CSS selector "[data-static="a "]"',
			start: {
				character: 437,
				column: 1,
				line: 18
			}
		}
	]
});
