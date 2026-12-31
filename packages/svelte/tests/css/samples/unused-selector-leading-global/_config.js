import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ":global(.x) .unused"',
			start: {
				line: 4,
				column: 1,
				character: 30
			},
			end: {
				line: 4,
				column: 20,
				character: 49
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ":global(.x).unused"',
			start: {
				line: 9,
				column: 1,
				character: 76
			},
			end: {
				line: 9,
				column: 19,
				character: 94
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ":global(.y) .unused"',
			start: {
				line: 10,
				column: 1,
				character: 97
			},
			end: {
				line: 10,
				column: 20,
				character: 116
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ":global(.x) .unused"',
			start: {
				line: 16,
				column: 2,
				character: 173
			},
			end: {
				line: 16,
				column: 21,
				character: 192
			}
		}
	]
});
