import { chromium, type Browser } from '@playwright/test';
import { build } from 'esbuild';
import * as path from 'node:path';
import { compile } from 'svelte/compiler';
import { afterAll, assert, beforeAll, test } from 'vitest';

let browser: Browser;

beforeAll(async () => {
	browser = await chromium.launch();
});

afterAll(async () => {
	await browser?.close();
});

for (const method of ['mount', 'hydrate']) {
	test(`${method} initializes DOM operations without the side-effect import`, async () => {
		const { outputFiles } = await build({
			stdin: {
				contents: `
					import { ${method}, unmount } from 'svelte';
					import App from './App.svelte';
					export const render = (target) => ${method}(App, { target, recover: false });
					export { unmount };
				`,
				resolveDir: __dirname
			},
			bundle: true,
			write: false,
			format: 'iife',
			globalName: 'app',
			conditions: ['browser', 'production'],
			logOverride: { 'ignored-bare-import': 'silent' },
			plugins: [
				{
					name: 'side-effect-free-library',
					setup(build) {
						// A library that bundles Svelte into a package marked `sideEffects: false`
						// loses this import when the consumer bundles it again.
						build.onResolve({ filter: /^svelte\/internal\/init-operations$/ }, () => ({
							path: path.resolve(__dirname, '../../src/internal/init-operations.js'),
							sideEffects: false
						}));
						build.onResolve({ filter: /App\.svelte$/ }, () => ({
							path: 'App.svelte',
							namespace: 'component'
						}));
						build.onLoad({ filter: /./, namespace: 'component' }, () => ({
							contents: compile('<p>Hello from the library</p>', { filename: 'App.svelte' }).js
								.code,
							resolveDir: __dirname
						}));
					}
				}
			]
		});

		// Each entry point needs a fresh runtime: mounting first would mask hydration's init.
		const page = await browser.newPage();
		try {
			await page.setContent(
				method === 'hydrate'
					? '<main><!--[--><p>Hello from the library</p><!--]--></main>'
					: '<main></main>'
			);
			await page.addScriptTag({ content: outputFiles[0].text });
			const result = await page.evaluate(async () => {
				const target = document.querySelector('main')!;
				const original = target.querySelector('p');
				// @ts-expect-error defined by the bundle
				const instance = app.render(target);
				const html = target.innerHTML;
				const reused = original === target.querySelector('p');
				// @ts-expect-error defined by the bundle
				await app.unmount(instance);
				return { html, reused, empty: target.innerHTML === '' };
			});
			assert.include(result.html, '<p>Hello from the library</p>');
			if (method === 'hydrate') assert.isTrue(result.reused);
			assert.isTrue(result.empty);
		} finally {
			await page.close();
		}
	});
}
