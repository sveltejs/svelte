import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			end: {
				character: 58,
				column: 21,
				line: 4
			},
			message: 'Unused CSS selector "[class~="ÉPINGLÉ" i]"',
			start: {
				character: 38,
				column: 1,
				line: 4
			}
		}
	]
});
