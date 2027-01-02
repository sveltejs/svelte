import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'class_directive_deprecated',
			end: {
				character: 65,
				column: 17,
				line: 5
			},
			message:
				'`class:` directives are deprecated. Use a `class` attribute with an object or array instead',
			start: {
				character: 53,
				column: 5,
				line: 5
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 215,
				column: 21,
				line: 11
			},
			message: 'Unused CSS selector "[class~="missing" i]"',
			start: {
				character: 195,
				column: 1,
				line: 11
			}
		},
		{
			code: 'css_unused_selector',
			end: {
				character: 241,
				column: 8,
				line: 12
			},
			message: 'Unused CSS selector ".ACTIVE"',
			start: {
				character: 234,
				column: 1,
				line: 12
			}
		}
	]
});
