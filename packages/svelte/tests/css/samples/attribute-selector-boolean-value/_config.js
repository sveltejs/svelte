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
				character: 169,
				column: 15,
				line: 8
			},
			message: 'Unused CSS selector "[disabled*=""]"',
			start: {
				character: 155,
				column: 1,
				line: 8
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 202,
				column: 15,
				line: 9
			},
			message: 'Unused CSS selector "[disabled^=""]"',
			start: {
				character: 188,
				column: 1,
				line: 9
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 235,
				column: 15,
				line: 10
			},
			message: 'Unused CSS selector "[disabled$=""]"',
			start: {
				character: 221,
				column: 1,
				line: 10
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 270,
				column: 15,
				line: 11
			},
			message: 'Unused CSS selector "[disabled~=""]"',
			start: {
				character: 256,
				column: 1,
				line: 11
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 302,
				column: 12,
				line: 12
			},
			message: 'Unused CSS selector "[class~=""]"',
			start: {
				character: 291,
				column: 1,
				line: 12
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 334,
				column: 12,
				line: 13
			},
			message: 'Unused CSS selector "[class^=""]"',
			start: {
				character: 323,
				column: 1,
				line: 13
			}
		}
	]
});
