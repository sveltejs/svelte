import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "[title=b ]"',
			start: {
				line: 33,
				column: 1,
				character: 452
			},
			end: {
				line: 33,
				column: 11,
				character: 462
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "[title=" g "]"',
			start: {
				line: 42,
				column: 1,
				character: 561
			},
			end: {
				line: 42,
				column: 14,
				character: 574
			}
		}
	]
});
