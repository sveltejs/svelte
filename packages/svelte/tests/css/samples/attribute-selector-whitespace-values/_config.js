import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "span[class*=" icon-"]"',
			start: {
				line: 15,
				column: 1,
				character: 347
			},
			end: {
				line: 15,
				column: 22,
				character: 368
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "[aria-label="Save file"]"',
			start: {
				line: 18,
				column: 1,
				character: 389
			},
			end: {
				line: 18,
				column: 25,
				character: 413
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "p[class^="tab "]"',
			start: {
				line: 24,
				column: 1,
				character: 479
			},
			end: {
				line: 24,
				column: 17,
				character: 495
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "i[class$="foo "]"',
			start: {
				line: 33,
				column: 1,
				character: 599
			},
			end: {
				line: 33,
				column: 17,
				character: 615
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "b[class="bar foo"]"',
			start: {
				line: 39,
				column: 1,
				character: 675
			},
			end: {
				line: 39,
				column: 19,
				character: 693
			}
		}
	]
});
