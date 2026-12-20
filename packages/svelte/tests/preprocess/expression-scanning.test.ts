import { Parser, type tokenizer } from 'acorn';
import { preprocess } from 'svelte/compiler';
import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => vi.restoreAllMocks());

for (const tag of ['script', 'style'] as const) {
	for (const quote of ['"', "'"]) {
		test(`does not rescan literal braces in ${quote}-quoted ${tag} attributes`, async () => {
			const length = 1024;
			const value = '{'.repeat(length);
			const source = `<${tag} data-literal=${quote}${value}${quote}>content</${tag}>`;
			const get_token = vi.spyOn(
				Parser.prototype as unknown as ReturnType<typeof tokenizer>,
				'getToken'
			);
			const hook = vi.fn(({ content, attributes }) => {
				expect(attributes['data-literal']).toBe(value);
				return { code: content };
			});

			const result = await preprocess(source, { [tag]: hook });

			expect(result.code).toBe(source);
			expect(hook).toHaveBeenCalledTimes(1);
			// Count work rather than wall-clock time so slow CI cannot hide a regression.
			expect(get_token.mock.calls.length).toBeLessThan(length * 4);
		});
	}

	test(`does not rescan unmatched braces in template text before a ${tag}`, async () => {
		const length = 1024;
		const source = '{'.repeat(length) + `\n<${tag}>content</${tag}>`;
		const get_token = vi.spyOn(
			Parser.prototype as unknown as ReturnType<typeof tokenizer>,
			'getToken'
		);
		const hook = vi.fn(({ content }) => ({ code: content }));

		const result = await preprocess(source, { [tag]: hook });

		expect(result.code).toBe(source);
		expect(hook).toHaveBeenCalledTimes(1);
		expect(get_token.mock.calls.length).toBeLessThan(length * 4);
	});
}

test('does not rescan a failed expression that reaches the end of the input', async () => {
	const length = 1024;
	const source = '{'.repeat(length) + '\n// <script>';
	const get_token = vi.spyOn(
		Parser.prototype as unknown as ReturnType<typeof tokenizer>,
		'getToken'
	);
	const hook = vi.fn();

	expect((await preprocess(source, { script: hook })).code).toBe(source);
	expect(hook).not.toHaveBeenCalled();
	expect(get_token.mock.calls.length).toBeLessThan(length * 4);
});

test.each(['', '\n'])('resumes expression scanning after a literal attribute (%j)', async (gap) => {
	const source = `<script data-literal="{{{"></script>${gap}<div title={ '<script>literal</script>' }></div><script>real</script>`;
	const hook = vi.fn(({ content }) => ({ code: content }));

	expect((await preprocess(source, { script: hook })).code).toBe(source);
	expect(hook.mock.calls.map(([{ content }]) => content)).toEqual(['', 'real']);
});

test('shares failed scans across tags without hiding expressions in quoted tokens', async () => {
	const length = 256;
	const source = '<script data-literal="{">content</script>'.repeat(length);
	const get_token = vi.spyOn(
		Parser.prototype as unknown as ReturnType<typeof tokenizer>,
		'getToken'
	);
	const hook = vi.fn(({ content }) => ({ code: content }));

	expect((await preprocess(source, { script: hook })).code).toBe(source);
	expect(hook).toHaveBeenCalledTimes(length);
	expect(get_token.mock.calls.length).toBeLessThan(source.length * 4);
});

test('retains the ends of balanced expressions inside a failed scan', async () => {
	const source = `{\n<div title={() => ({ text: '<script>literal</script>' })}></div><script>real</script>`;
	const hook = vi.fn(({ content }) => ({ code: content }));

	expect((await preprocess(source, { script: hook })).code).toBe(source);
	expect(hook.mock.calls.map(([{ content }]) => content)).toEqual(['real']);
});
