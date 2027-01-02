import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ":global(.x) > u"',
			start: { character: 53, column: 1, line: 6 },
			end: { character: 68, column: 16, line: 6 }
		}
	]
});
