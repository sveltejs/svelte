import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 1053,
				column: 20,
				line: 29
			},
			message: 'Unused CSS selector "[class~="md\\:grid"]"',
			start: {
				character: 1034,
				column: 1,
				line: 29
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1088,
				column: 18,
				line: 30
			},
			message: 'Unused CSS selector "[title="\\ffffff"]"',
			start: {
				character: 1071,
				column: 1,
				line: 30
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1130,
				column: 25,
				line: 31
			},
			message: 'Unused CSS selector "[data-other-size=\\32 xl]"',
			start: {
				character: 1106,
				column: 1,
				line: 31
			}
		}
	]
});
