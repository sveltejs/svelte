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

	const root_cases = [
		{
			description: 'keeps component hash off :root class modifier with :has()',
			template: '<div class="dialog">Dialog</div>',
			input: ':root.dark:has(.dialog) { background: pink; }',
			expected: ':root.dark:has(.dialog:where(.svelte-xyz)) { background: pink; }',
			warnings: []
		},
		{
			description: 'keeps component hash off :root class modifier with :HAS()',
			template: '<div class="dialog">Dialog</div>',
			input: ':root.dark:HAS(.dialog) { background: pink; }',
			expected: ':root.dark:HAS(.dialog:where(.svelte-xyz)) { background: pink; }',
			warnings: []
		},
		{
			description: 'keeps component hash off :root attribute modifier with :HAS()',
			template: '<div class="dialog">Dialog</div>',
			input: ':root[data-theme="dark"]:HAS(.dialog) { background: pink; }',
			expected: ':root[data-theme="dark"]:HAS(.dialog:where(.svelte-xyz)) { background: pink; }',
			warnings: []
		},
		{
			description: 'preserves :not() argument alongside :has() on :root',
			template: '<div class="dialog">Dialog</div>',
			input: ':root:not(.light):has(.dialog) { background: pink; }',
			expected: ':root:not(.light):has(.dialog:where(.svelte-xyz)) { background: pink; }',
			warnings: []
		},
		{
			description: 'preserves :NOT() argument alongside :has() on :root',
			template: '<div class="dialog">Dialog</div>',
			input: ':root:NOT(.light):has(.dialog) { background: pink; }',
			expected: ':root:NOT(.light):has(.dialog:where(.svelte-xyz)) { background: pink; }',
			warnings: []
		},
		{
			description: 'preserves :IS() arguments alongside :has() on :root',
			template: '<div class="dialog">Dialog</div>',
			input: ':root:IS(.dark, .dim):has(.dialog) { background: pink; }',
			expected: ':root:IS(.dark, .dim):has(.dialog:where(.svelte-xyz)) { background: pink; }',
			warnings: []
		},
		{
			description: 'preserves :WHERE() arguments alongside :has() on :root',
			template: '<div class="dialog">Dialog</div>',
			input: ':root:WHERE(.dark, .dim):has(.dialog) { background: pink; }',
			expected: ':root:WHERE(.dark, .dim):has(.dialog:where(.svelte-xyz)) { background: pink; }',
			warnings: []
		},
		{
			description: 'keeps :root:has() descendant rule for top-level siblings',
			template: '<input type="checkbox" checked /><div class="panel">Panel</div>',
			input: ':root:has(input:checked) .panel { background: pink; }',
			expected:
				':root:has(input:where(.svelte-xyz):checked) .panel:where(.svelte-xyz) { background: pink; }',
			warnings: []
		},
		{
			description: 'keeps :root:HAS() descendant rule for top-level siblings',
			template: '<input type="checkbox" checked /><div class="panel">Panel</div>',
			input: ':root:HAS(input:checked) .panel { background: pink; }',
			expected:
				':root:HAS(input:where(.svelte-xyz):checked) .panel:where(.svelte-xyz) { background: pink; }',
			warnings: []
		},
		{
			description: 'keeps :root:HAS() descendant rule across separate sibling subtrees',
			template:
				'<div class="a"><input type="checkbox" checked /></div><div class="b"><div class="panel">Panel</div></div>',
			input: ':root:HAS(input:checked) .panel { background: pink; }',
			expected:
				':root:HAS(input:where(.svelte-xyz):checked) .panel:where(.svelte-xyz) { background: pink; }',
			warnings: []
		},
		{
			description: 'keeps :root:has() rule when combining modifier, :NOT(), and descendant',
			template: '<input type="checkbox" checked /><div class="panel">Panel</div>',
			input: ':root.dark:NOT(.light):HAS(input:checked) .panel { background: pink; }',
			expected:
				':root.dark:NOT(.light):HAS(input:where(.svelte-xyz):checked) .panel:where(.svelte-xyz) { background: pink; }',
			warnings: []
		},
		{
			description: 'prunes :root:HAS() descendant rule when :has() target is unused',
			template: '<div class="panel">Panel</div>',
			input: ':root:HAS(input:checked) .panel { background: pink; }',
			expected: '/* (unused) :root:HAS(input:checked) .panel { background: pink; }*/',
			warnings: ['css_unused_selector']
		},
		{
			description: 'prunes :root:HAS() descendant rule when descendant target is unused',
			template: '<input type="checkbox" checked />',
			input: ':root:HAS(input:checked) .panel { background: pink; }',
			expected: '/* (unused) :root:HAS(input:checked) .panel { background: pink; }*/',
			warnings: ['css_unused_selector']
		},
		{
			description: 'keeps chained :root:has() rule when targets are separate top-level siblings',
			template: '<div class="a"></div><div class="b"></div><div class="target"></div>',
			input: ':root:has(.a):has(.b) .target { color: red; }',
			expected:
				':root:has(.a:where(.svelte-xyz)):has(.b:where(.svelte-xyz)) .target:where(.svelte-xyz) { color: red; }',
			warnings: []
		},
		{
			description: 'keeps chained :root:HAS() rule when targets are separate top-level siblings',
			template: '<div class="a"></div><div class="b"></div><div class="target"></div>',
			input: ':root:HAS(.a):HAS(.b) .target { color: red; }',
			expected:
				':root:HAS(.a:where(.svelte-xyz)):HAS(.b:where(.svelte-xyz)) .target:where(.svelte-xyz) { color: red; }',
			warnings: []
		},
		{
			description: 'keeps chained :root:HAS() rule combining local and global targets',
			template: '<div class="a"></div><div class="target"></div>',
			input: ':root:HAS(.a):HAS(:global(.dark)) .target { color: red; }',
			expected:
				':root:HAS(.a:where(.svelte-xyz)):HAS(.dark) .target:where(.svelte-xyz) { color: red; }',
			warnings: []
		},
		{
			description: 'prunes chained :root:HAS() rule when one target is unused',
			template: '<div class="a"></div><div class="target"></div>',
			input: ':root:HAS(.a):HAS(.missing) .target { color: red; }',
			expected: '/* (unused) :root:HAS(.a):HAS(.missing) .target { color: red; }*/',
			warnings: ['css_unused_selector']
		}
	];

	for (const { description, template, input, expected, warnings } of root_cases) {
		it(description, () => {
			const result = compile_css(template, input);
			assert.equal(result.css, expected);
			assert.deepEqual(result.warnings, warnings);
		});
	}

	it('scopes sibling input outside the panel wrapper for :root:HAS() descendant rules', () => {
		const result = compile(
			'<input type="checkbox" class="outside" /><div><input type="checkbox" class="inside" checked /><div class="panel">Panel</div></div><style>:root:HAS(input:checked) .panel { background: pink; }</style>',
			{
				filename: 'SvelteComponent.svelte',
				cssHash: () => 'svelte-xyz'
			}
		);
		assert.match(result.js.code, /class="outside svelte-xyz"/);
		assert.match(result.js.code, /class="inside svelte-xyz"/);
		assert.match(result.js.code, /class="panel svelte-xyz"/);
		assert.deepEqual(result.warnings, []);
	});
});
