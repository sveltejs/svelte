import * as fs from 'node:fs';
import { assert, expect, it } from 'vitest';
import { compile, compileModule, parse, type CompileError } from 'svelte/compiler';
import { suite, type BaseTest } from '../suite';
import { read_file } from '../helpers.js';

interface CompilerErrorTest extends BaseTest {
	async?: boolean;
	error: {
		code: string;
		message: string;
		position?: [number, number];
	};
}

/**
 * Remove the "https://svelte.dev/e/..." link
 */
function strip_link(message: string) {
	return message.slice(0, message.lastIndexOf('\n'));
}

const { test, run } = suite<CompilerErrorTest>((config, cwd) => {
	if (!fs.existsSync(`${cwd}/main.svelte`) && !fs.existsSync(`${cwd}/main.svelte.js`)) {
		throw new Error('Expected main.svelte or main.svelte.js');
	}

	if (fs.existsSync(`${cwd}/main.svelte`)) {
		let caught_error = false;

		try {
			compile(read_file(`${cwd}/main.svelte`), {
				generate: 'client',
				experimental: { async: config.async ?? false }
			});
		} catch (e) {
			const error = e as CompileError;

			caught_error = true;

			expect(error.code).toBe(config.error.code);
			expect(strip_link(error.message)).toBe(config.error.message);

			if (config.error.position) {
				expect(error.position).toEqual(config.error.position);
			}
		}

		if (!caught_error) {
			assert.fail('Expected an error');
		}
	}

	if (fs.existsSync(`${cwd}/main.svelte.js`)) {
		let caught_error = false;

		try {
			compileModule(read_file(`${cwd}/main.svelte.js`), {
				generate: 'client'
			});
		} catch (e) {
			const error = e as CompileError;

			caught_error = true;

			expect(error.code).toEqual(config.error.code);
			expect(strip_link(error.message)).toEqual(config.error.message);

			if (config.error.position) {
				expect(error.position).toEqual(config.error.position);
			}
		}

		if (!caught_error) {
			assert.fail('Expected an error');
		}
	}
});

export { test };

await run(__dirname);

it.each(['{x as number}', '{x as number}<div>'])(
	'does not repeat warnings during the TypeScript retry: %s',
	(template) => {
		const warnings: string[] = [];
		const options = {
			warningFilter: (warning: { code: string }) => {
				warnings.push(warning.code);
				return true;
			}
		};
		const script = '<script unknown></script>';

		try {
			compile(script + template, options);
			expect.fail('Expected an error');
		} catch (error: any) {
			expect(error.message.includes('did you forget')).toBe(!template.includes('<div>'));
			expect(error.toJSON().message).toBe(error.message);
			expect(error.toString()).toContain(error.message);
		}

		expect(warnings).toEqual(['script_unknown_attribute']);

		// Warning suppression must be undone whether the retry succeeds or fails.
		compile(script, options);
		expect(warnings).toEqual(['script_unknown_attribute', 'script_unknown_attribute']);
	}
);

it('limits template nesting, not the total number of elements', () => {
	const source = '<div>'.repeat(2000) + '</div>'.repeat(2000);
	expect(() => compile(source, {})).toThrowError(
		expect.objectContaining({ name: 'CompileError', code: 'template_too_deep' })
	);

	compile('<div></div>'.repeat(2000), {});
});

it('counts an else-if chain as one level of template nesting', () => {
	const chain = '{#if ok}a' + '{:else if ok}b'.repeat(299);
	compile(chain + '<Foo><Bar /></Foo>{/if}', {});

	const open = '{#if ok}a{:else if other}b{:else}' + '<div>'.repeat(63);
	expect(() => parse(open + '{#if ok}{/if}' + '</div>'.repeat(63) + '{/if}')).toThrowError(
		expect.objectContaining({ code: 'template_too_deep', position: [open.length, open.length] })
	);
});

it('bounds recursive AST walks and unflattened async branches', () => {
	const error = expect.objectContaining({ code: 'template_too_deep' });
	expect(() => parse('{#if ok}a' + '{:else if ok}b'.repeat(2000) + '{/if}')).toThrowError(error);
	expect(() =>
		compile('{#if ok}a' + '{:else if await ok}b'.repeat(64) + '{/if}', {
			experimental: { async: true }
		})
	).toThrowError(error);
});

it('counts unflattened else-if branches together with enclosing and nested elements', () => {
	const options = { experimental: { async: true } };
	const open = '<div>'.repeat(62) + '{#if ok}a{:else if ok}b{:else if await ok}';
	const close = '{/if}' + '</div>'.repeat(62);
	compile(open + '<Foo /><textarea>content</textarea>' + close, options);
	expect(() => compile(open + '<Foo></Foo>' + close, options)).toThrowError(
		expect.objectContaining({ code: 'template_too_deep', position: [open.length, open.length] })
	);
});

it('compiles nested components at the limit and reports the first excess block', () => {
	const open = '<svelte:component this={Component}>'.repeat(64);
	const close = '</svelte:component>'.repeat(64);
	compile(open + 'content' + close, { dev: true });

	expect(() => parse(open + '{#if ok}{/if}' + close, { modern: true, loose: true })).toThrowError(
		expect.objectContaining({
			code: 'template_too_deep',
			message: expect.stringContaining('Template nesting exceeds the maximum depth of 64 levels'),
			position: [open.length, open.length]
		})
	);
});

it('resets the compiler state including filename', () => {
	// start with something that succeeds
	compile('<div>hello</div>', { filename: 'foo.svelte' });
	// then try something that fails in the parsing stage
	try {
		compile('<p>hello<div>invalid</p>', { filename: 'bar.svelte' });
		expect.fail('Expected an error');
	} catch (e: any) {
		expect(e.toString()).toContain('bar.svelte');
	}
});
