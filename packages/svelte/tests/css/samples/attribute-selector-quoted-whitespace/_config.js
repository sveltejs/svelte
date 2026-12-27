import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "[title=b ]"',
			start: {
				line: 27,
				column: 1,
				character: 318
			},
			end: {
				line: 27,
				column: 11,
				character: 328
			}
		}
	]
});
