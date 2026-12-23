import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "p[text="été"]"',
			start: { character: 193, line: 8, column: 1 },
			end: { character: 206, line: 8, column: 14 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "p[lang="en" S]"',
			start: { character: 225, line: 9, column: 1 },
			end: { character: 239, line: 9, column: 15 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ":is([autocomplete="on"], [autocomplete="off"])"',
			start: { character: 301, line: 11, column: 1 },
			end: { character: 347, line: 11, column: 47 }
		}
	]
});
