import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".b"',
			start: {
				line: 5,
				column: 9,
				character: 80
			},
			end: {
				line: 5,
				column: 11,
				character: 82
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".b"',
			start: {
				line: 6,
				column: 12,
				character: 113
			},
			end: {
				line: 6,
				column: 14,
				character: 115
			}
		}
	]
});
