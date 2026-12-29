import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 754,
				column: 20,
				line: 21
			},
			message: 'Unused CSS selector "[class~="md\\:grid"]"',
			start: {
				character: 735,
				column: 1,
				line: 21
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 789,
				column: 18,
				line: 22
			},
			message: 'Unused CSS selector "[title="\\ffffff"]"',
			start: {
				character: 772,
				column: 1,
				line: 22
			}
		}
	]
});
