import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".b .x :global(.g)"',
			start: {
				line: 5,
				column: 0,
				character: 116
			},
			end: {
				line: 5,
				column: 17,
				character: 133
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".b .x:global(.g)"',
			start: {
				line: 9,
				column: 0,
				character: 169
			},
			end: {
				line: 9,
				column: 16,
				character: 185
			}
		},
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".b:global(.g)"',
			start: {
				line: 12,
				column: 11,
				character: 216
			},
			end: {
				line: 12,
				column: 24,
				character: 229
			}
		}
	]
});
