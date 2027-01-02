import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 664,
				column: 32,
				line: 33
			},
			message: 'Unused CSS selector "button[aria-label=\'Close door\']"',
			start: {
				character: 633,
				column: 1,
				line: 33
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 705,
				column: 19,
				line: 37
			},
			message: 'Unused CSS selector "p[title=\'a and e\']"',
			start: {
				character: 687,
				column: 1,
				line: 37
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 751,
				column: 24,
				line: 41
			},
			message: 'Unused CSS selector "a[href=\'/docs/c/intro\']"',
			start: {
				character: 728,
				column: 1,
				line: 41
			}
		}
	]
});
