import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "span[class*=" icon-"]"',
			start: {
				line: 21,
				column: 1,
				character: 466
			},
			end: {
				line: 21,
				column: 22,
				character: 487
			}
		}
	]
});
