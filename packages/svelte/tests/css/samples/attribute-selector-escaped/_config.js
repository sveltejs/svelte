import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 1067,
				column: 20,
				line: 29
			},
			message: 'Unused CSS selector "[class~="md\\:grid"]"',
			start: {
				character: 1048,
				column: 1,
				line: 29
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1102,
				column: 18,
				line: 30
			},
			message: 'Unused CSS selector "[title="\\ffffff"]"',
			start: {
				character: 1085,
				column: 1,
				line: 30
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1144,
				column: 25,
				line: 31
			},
			message: 'Unused CSS selector "[data-other-size=\\32 xl]"',
			start: {
				character: 1120,
				column: 1,
				line: 31
			}
		}
	]
});
