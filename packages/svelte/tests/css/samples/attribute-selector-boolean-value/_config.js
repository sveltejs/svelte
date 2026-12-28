import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 136,
				column: 22,
				line: 7
			},
			message: 'Unused CSS selector "[disabled="disabled"]"',
			start: {
				character: 115,
				column: 1,
				line: 7
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 235,
				column: 15,
				line: 10
			},
			message: 'Unused CSS selector "[disabled~=""]"',
			start: {
				character: 221,
				column: 1,
				line: 10
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 267,
				column: 12,
				line: 11
			},
			message: 'Unused CSS selector "[class~=""]"',
			start: {
				character: 256,
				column: 1,
				line: 11
			}
		}
	]
});
