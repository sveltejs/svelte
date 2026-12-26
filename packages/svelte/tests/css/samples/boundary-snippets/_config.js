import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'a11y_missing_content',
			message: '`<h2>` element should contain text',
			start: { line: 22, column: 0, character: 265 },
			end: { line: 22, column: 9, character: 274 }
		},
		{
			code: 'a11y_missing_content',
			message: '`<h1>` element should contain text',
			start: { line: 25, column: 1, character: 283 },
			end: { line: 25, column: 10, character: 292 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "h2 + p"',
			start: { line: 55, column: 1, character: 886 },
			end: { line: 55, column: 7, character: 892 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "h2 ~ i"',
			start: { line: 56, column: 1, character: 910 },
			end: { line: 56, column: 7, character: 916 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "i + p"',
			start: { line: 57, column: 1, character: 934 },
			end: { line: 57, column: 6, character: 939 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "b + p"',
			start: { line: 58, column: 1, character: 957 },
			end: { line: 58, column: 6, character: 962 }
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "article p"',
			start: { line: 59, column: 1, character: 980 },
			end: { line: 59, column: 10, character: 989 }
		}
	]
});
