import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 1136,
				column: 20,
				line: 31
			},
			message: 'Unused CSS selector "[class~="md\\:grid"]"',
			start: {
				character: 1117,
				column: 1,
				line: 31
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1171,
				column: 18,
				line: 32
			},
			message: 'Unused CSS selector "[title="\\ffffff"]"',
			start: {
				character: 1154,
				column: 1,
				line: 32
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1213,
				column: 25,
				line: 33
			},
			message: 'Unused CSS selector "[data-other-size=\\32 xl]"',
			start: {
				character: 1189,
				column: 1,
				line: 33
			}
		}
	]
});
