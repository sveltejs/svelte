import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector "h3 + strong"',
			start: { character: 996, column: 1, line: 50 },
			end: { character: 1007, column: 12, line: 50 }
		}
	]
});
