import { test } from '../../test';

export default test({
	warnings: [
		{
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".forth"\nhttps://svelte.dev/e/css_unused_selector',
			start: {
				line: 10,
				column: 2,
				character: 290
			},
			end: {
				line: 10,
				column: 8,
				character: 296
			}
		}
	]
});
