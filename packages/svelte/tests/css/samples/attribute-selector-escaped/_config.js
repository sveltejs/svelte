import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 1178,
				column: 20,
				line: 32
			},
			message: 'Unused CSS selector "[class~="md\\:grid"]"',
			start: {
				character: 1159,
				column: 1,
				line: 32
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1213,
				column: 18,
				line: 33
			},
			message: 'Unused CSS selector "[title="\\ffffff"]"',
			start: {
				character: 1196,
				column: 1,
				line: 33
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1255,
				column: 25,
				line: 34
			},
			message: 'Unused CSS selector "[data-other-size=\\32 xl]"',
			start: {
				character: 1231,
				column: 1,
				line: 34
			}
		}
	]
});
