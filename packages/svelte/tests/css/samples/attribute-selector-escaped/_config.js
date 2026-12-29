import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 950,
				column: 20,
				line: 26
			},
			message: 'Unused CSS selector "[class~="md\\:grid"]"',
			start: {
				character: 931,
				column: 1,
				line: 26
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 985,
				column: 18,
				line: 27
			},
			message: 'Unused CSS selector "[title="\\ffffff"]"',
			start: {
				character: 968,
				column: 1,
				line: 27
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 1027,
				column: 25,
				line: 28
			},
			message: 'Unused CSS selector "[data-other-size=\\32 xl]"',
			start: {
				character: 1003,
				column: 1,
				line: 28
			}
		}
	]
});
