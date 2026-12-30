import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 670,
				column: 8,
				line: 22
			},
			message: 'Unused CSS selector "#nbsp.a"',
			start: {
				character: 663,
				column: 1,
				line: 22
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 706,
				column: 19,
				line: 23
			},
			message: 'Unused CSS selector "#exact[title="a "]"',
			start: {
				character: 688,
				column: 1,
				line: 23
			}
		}
	]
});
