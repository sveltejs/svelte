import { assert, describe, it } from 'vitest';
import { compile } from 'svelte/compiler';

const enabled = { generate: 'client', experimental: { customRenderer: 'my-renderer' } } as const;

describe('customRenderer option parsing', () => {
	const valid: Array<[string, string]> = [
		['null', '<svelte:options customRenderer={null} />'],
		['string', '<svelte:options customRenderer="my-renderer" />'],
		['string literal', '<svelte:options customRenderer={"my-renderer"} />']
	];

	for (const [name, source] of valid) {
		it(`accepts ${name}`, () => {
			assert.doesNotThrow(() => compile(source, enabled));
		});
	}

	const invalid: Array<[string, string]> = [
		['true', '<svelte:options customRenderer={true} />'],
		['false', '<svelte:options customRenderer={false} />'],
		['bare', '<svelte:options customRenderer />'],
		['identifier', '<svelte:options customRenderer={renderer} />'],
		['call expression', '<svelte:options customRenderer={get()} />'],
		['template literal', '<svelte:options customRenderer={`x`} />'],
		['mixed text', '<svelte:options customRenderer="a{b}" />'],
		['numeric literal', '<svelte:options customRenderer={42} />'],
		['object literal', '<svelte:options customRenderer={{}} />'],
		['undefined', '<svelte:options customRenderer={undefined} />']
	];

	for (const [name, source] of invalid) {
		it(`rejects ${name}`, () => {
			assert.throws(() => compile(source, enabled), /svelte_options_invalid_attribute_value/);
		});
	}
});

describe('customRenderer function resolver validation', () => {
	const invalid: Array<[string, unknown]> = [
		['number', () => 42],
		['true', () => true],
		['false', () => false],
		['object', () => ({})],
		['undefined', () => undefined]
	];

	for (const [name, resolver] of invalid) {
		it(`rejects a resolver returning ${name}`, () => {
			assert.throws(
				() =>
					compile('<div></div>', {
						generate: 'client',
						// @ts-expect-error intentionally invalid return value
						experimental: { customRenderer: resolver }
					}),
				/customRenderer/
			);
		});
	}

	const valid: Array<[string, unknown]> = [
		['string', () => 'my-renderer'],
		['null', () => null]
	];

	for (const [name, resolver] of valid) {
		it(`accepts a resolver returning ${name}`, () => {
			assert.doesNotThrow(() =>
				compile('<div></div>', {
					generate: 'client',
					// @ts-expect-error resolver typed loosely for the test table
					experimental: { customRenderer: resolver }
				})
			);
		});
	}
});

describe('customRenderer global option', () => {
	it('rejects `false`', () => {
		assert.throws(
			() =>
				compile('<div></div>', {
					generate: 'client',
					// @ts-expect-error `false` is not a valid value, omit the option instead
					experimental: { customRenderer: false }
				}),
			/customRenderer should be true, a string or a function/
		);
	});
});

describe('customRenderer global module path', () => {
	const relative = [
		'./renderer.js',
		'../renderer.js',
		'.\\renderer.js',
		'..\\renderer.js',
		'.',
		'..'
	];

	for (const path of relative) {
		it(`rejects the relative path ${JSON.stringify(path)}`, () => {
			assert.throws(
				() =>
					compile('<div></div>', { generate: 'client', experimental: { customRenderer: path } }),
				/customRenderer cannot be a relative path/
			);
		});
	}

	const allowed = [
		'my-renderer',
		'@scope/renderer',
		'$lib/renderer.js',
		'/src/renderer.js',
		'C:\\project\\renderer.js',
		'.hidden/renderer.js'
	];

	for (const path of allowed) {
		it(`accepts ${JSON.stringify(path)}`, () => {
			assert.doesNotThrow(() =>
				compile('<div></div>', { generate: 'client', experimental: { customRenderer: path } })
			);
		});
	}

	it('still accepts relative paths from a resolver function or `<svelte:options>`', () => {
		assert.doesNotThrow(() =>
			compile('<div></div>', {
				generate: 'client',
				experimental: { customRenderer: () => './renderer.js' }
			})
		);
		assert.doesNotThrow(() =>
			compile('<svelte:options customRenderer="./renderer.js" /><div></div>', {
				generate: 'client',
				experimental: { customRenderer: true }
			})
		);
	});
});

describe('customRenderer function resolver returning null', () => {
	it('compiles the component as a DOM component that takes part in crossings', () => {
		const code = compile('<p>dom</p>', {
			filename: 'App.svelte',
			generate: 'client',
			experimental: { customRenderer: () => null }
		}).js.code;

		// the component takes part in crossings, so it can be rendered inside custom renderer content
		assert.include(code, '$.push_renderer(null)');
		assert.include(code, '$.is_crossing(null)');
	});

	it('rejects a resolver returning undefined with a helpful message', () => {
		assert.throws(
			() =>
				compile('<p>dom</p>', {
					filename: 'App.svelte',
					generate: 'client',
					// @ts-expect-error undefined is not a valid return value
					experimental: { customRenderer: () => undefined }
				}),
			/customRenderer function must return a string or null/
		);
	});
});

describe('customRenderer with styles', () => {
	const source = '<p>hello</p><style>p { color: red; }</style>';

	it('always injects styles via `append_styles` for custom renderer components regardless of `css` option', () => {
		for (const css of ['external', 'injected'] as const) {
			const result = compile(source, { ...enabled, css });

			assert.include(result.js.code, 'append_styles');
			assert.isNull(result.css);
		}
	});

	it('accepts an explicit `<svelte:options css="injected" />` in a custom renderer component', () => {
		const result = compile(`<svelte:options css="injected" />${source}`, enabled);

		assert.include(result.js.code, 'append_styles');
		assert.isNull(result.css);
	});

	it('still respects `css` option for DOM components when custom renderers are enabled', () => {
		const injected = compile(source, {
			generate: 'client',
			css: 'injected',
			experimental: { customRenderer: true }
		});

		assert.include(injected.js.code, 'append_styles');
		assert.isNull(injected.css);

		const external = compile(source, {
			generate: 'client',
			css: 'external',
			experimental: { customRenderer: true }
		});

		assert.notInclude(external.js.code, 'append_styles');
		assert.include(external.css?.code, 'color: red');
	});
});
