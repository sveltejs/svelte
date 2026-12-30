import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 237,
				column: 11,
				line: 11
			},
			message: 'Unused CSS selector ".b\\ffffff "',
			start: {
				character: 227,
				column: 1,
				line: 11
			}
		}
	]
});
