import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ":global(.x) > em"',
			start: { character: 435, column: 1, line: 23 },
			end: { character: 451, column: 17, line: 23 }
		}
	]
});
