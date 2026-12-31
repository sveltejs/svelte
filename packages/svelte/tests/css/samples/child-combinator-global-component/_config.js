import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ":global(.x) > em"',
			start: { character: 334, column: 1, line: 21 },
			end: { character: 350, column: 17, line: 21 }
		}
	]
});
