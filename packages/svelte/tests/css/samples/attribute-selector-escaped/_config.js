import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 497,
				column: 20,
				line: 16
			},
			message: 'Unused CSS selector "[class~="md\\:grid"]"',
			start: {
				character: 478,
				column: 1,
				line: 16
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 532,
				column: 18,
				line: 17
			},
			message: 'Unused CSS selector "[title="\\ffffff"]"',
			start: {
				character: 515,
				column: 1,
				line: 17
			}
		}
	]
});
