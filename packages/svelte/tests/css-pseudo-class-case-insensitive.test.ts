import { assert, describe, it } from 'vitest';
import { compile } from 'svelte/compiler';

function compile_css(template, selector) {
	const result = compile(`${template}<style>${selector}</style>`, {
		filename: 'SvelteComponent.svelte',
		cssHash: () => 'svelte-xyz'
	});

	return {
		css: result.css?.code ?? '',
		warnings: result.warnings.map((warning) => warning.code)
	};
}

const pairs = [
	{
		description: ':root class with :has()',
		template: '<div class="dialog"></div>',
		lower: ':root.dark:has(.dialog) { color: red; }',
		upper: ':root.dark:HAS(.dialog) { color: red; }',
		replacements: [[/:has\(/g, ':HAS(']]
	},
	{
		description: ':root :has() descendant',
		template: '<input type="checkbox" checked /><div class="panel">Panel</div>',
		lower: ':root:has(input:checked) .panel { color: red; }',
		upper: ':root:HAS(input:checked) .panel { color: red; }',
		replacements: [[/:has\(/g, ':HAS(']]
	},
	{
		description: ':root :not() with :has()',
		template: '<div class="dialog"></div>',
		lower: ':root:not(.light):has(.dialog) { color: red; }',
		upper: ':root:NOT(.light):HAS(.dialog) { color: red; }',
		replacements: [
			[/:not\(/g, ':NOT('],
			[/:has\(/g, ':HAS(']
		]
	}
];

describe('css pseudo-class case-insensitivity', () => {
	for (const { description, template, lower, upper, replacements } of pairs) {
		it(`matches lowercase output for ${description}`, () => {
			const lower_result = compile_css(template, lower);
			const upper_result = compile_css(template, upper);

			const expected_upper = replacements.reduce(
				(css, [pattern, replacement]) => css.replace(pattern, replacement),
				lower_result.css
			);

			assert.equal(upper_result.css, expected_upper);
			assert.deepEqual(upper_result.warnings, lower_result.warnings);
		});
	}
});
