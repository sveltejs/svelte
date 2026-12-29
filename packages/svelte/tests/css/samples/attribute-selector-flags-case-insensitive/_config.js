import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "[type="text" S]"',
			start: { line: 8, column: 1, character: 162 },
			end: { line: 8, column: 16, character: 177 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "[data-x="abc" S]"',
			start: { line: 9, column: 1, character: 198 },
			end: { line: 9, column: 17, character: 214 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "[data-x="abc" s]"',
			start: { line: 10, column: 1, character: 235 },
			end: { line: 10, column: 17, character: 251 }
		}
	]
});
