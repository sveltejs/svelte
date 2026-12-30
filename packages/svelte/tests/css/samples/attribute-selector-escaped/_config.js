import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 1111,
				column: 20,
				line: 30
			},
			message: 'Unused CSS selector "[class~="md\\:grid"]"',
			start: {
				character: 1092,
				column: 1,
				line: 30
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1146,
				column: 18,
				line: 31
			},
			message: 'Unused CSS selector "[title="\\ffffff"]"',
			start: {
				character: 1129,
				column: 1,
				line: 31
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1188,
				column: 25,
				line: 32
			},
			message: 'Unused CSS selector "[data-other-size=\\32 xl]"',
			start: {
				character: 1164,
				column: 1,
				line: 32
			}
		}
	]
});
