import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".a + .c"',
			start: { line: 32, column: 1, character: 625 },
			end: { line: 32, column: 8, character: 632 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".b + .f"',
			start: { line: 33, column: 1, character: 650 },
			end: { line: 33, column: 8, character: 657 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".c ~ .d"',
			start: { line: 34, column: 1, character: 675 },
			end: { line: 34, column: 8, character: 682 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".c ~ .e"',
			start: { line: 35, column: 1, character: 700 },
			end: { line: 35, column: 8, character: 707 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".d ~ .e"',
			start: { line: 36, column: 1, character: 725 },
			end: { line: 36, column: 8, character: 732 }
		}
	]
});
