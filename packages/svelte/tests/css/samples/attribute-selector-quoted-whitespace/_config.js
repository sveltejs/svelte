import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "[title=b ]"',
			start: {
				line: 34,
				column: 1,
				character: 522
			},
			end: {
				line: 34,
				column: 11,
				character: 532
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "[title=" g "]"',
			start: {
				line: 43,
				column: 1,
				character: 631
			},
			end: {
				line: 43,
				column: 14,
				character: 644
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "[aria-label="Save file"]"',
			start: {
				line: 55,
				column: 1,
				character: 795
			},
			end: {
				line: 55,
				column: 25,
				character: 819
			}
		}
	]
});
