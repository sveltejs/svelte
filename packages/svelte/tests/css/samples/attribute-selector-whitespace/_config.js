import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 783,
				column: 22,
				line: 27
			},
			message: 'Unused CSS selector "#static[class~="a b"]"',
			start: {
				character: 762,
				column: 1,
				line: 27
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 813,
				column: 13,
				line: 28
			},
			message: 'Unused CSS selector "#static.a\\ b"',
			start: {
				character: 801,
				column: 1,
				line: 28
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 838,
				column: 8,
				line: 29
			},
			message: 'Unused CSS selector "#nbsp.a"',
			start: {
				character: 831,
				column: 1,
				line: 29
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 874,
				column: 19,
				line: 30
			},
			message: 'Unused CSS selector "#exact[title="a "]"',
			start: {
				character: 856,
				column: 1,
				line: 30
			}
		}
	]
});
