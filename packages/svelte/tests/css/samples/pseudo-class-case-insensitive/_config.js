import { test } from '../../test';

export default test({
	warnings: [
		{
			filename: 'SvelteComponent.svelte',
			code: 'css_unused_selector',
			message: 'Unused CSS selector ".b"',
			start: {
				line: 8,
				column: 9,
				character: 167
			},
			end: {
				line: 8,
				column: 11,
				character: 169
			}
		}
	]
});
