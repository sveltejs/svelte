import { chromium, type Browser } from '@playwright/test';
import { build } from 'esbuild';
import * as path from 'node:path';
import { compile } from 'svelte/compiler';
import { afterAll, assert, beforeAll, expect, test } from 'vitest';

let browser: Browser;

beforeAll(async () => {
	browser = await chromium.launch();
});

afterAll(async () => {
	await browser?.close();
});

async function bundle(entry: string, dev: boolean, remove_init = false) {
	const { outputFiles } = await build({
		stdin: { contents: entry, resolveDir: __dirname },
		bundle: true,
		write: false,
		format: 'iife',
		globalName: 'app',
		conditions: ['browser', dev ? 'development' : 'production'],
		logOverride: { 'ignored-bare-import': 'silent' },
		plugins: [
			{
				name: 'side-effect-free-library',
				setup(build) {
					// A library that bundles Svelte into a package marked `sideEffects: false`
					// loses this import when the consumer bundles it again.
					build.onResolve({ filter: /^svelte\/internal\/init-operations$/ }, () => ({
						path: path.resolve(__dirname, '../../src/internal/init-operations.js'),
						sideEffects: !remove_init
					}));
					build.onResolve({ filter: /App\.svelte$/ }, () => ({
						path: 'App.svelte',
						namespace: 'component'
					}));
					build.onLoad({ filter: /./, namespace: 'component' }, () => ({
						contents: compile('<p>Hello from the library</p>', { filename: 'App.svelte', dev }).js
							.code,
						resolveDir: __dirname
					}));
				}
			}
		]
	});
	return outputFiles[0].text;
}

for (const dev of [false, true]) {
	for (const method of ['mount', 'hydrate']) {
		for (const remove_init of [false, true]) {
			test(`${method}, dev: ${dev}, removed initialization: ${remove_init}`, async () => {
				const code = await bundle(
					`
						import { ${method}, unmount } from 'svelte';
						import App from './App.svelte';
						export const render = (target) => ${method}(App, { target });
						export { unmount };
					`,
					dev,
					remove_init
				);

				// Each case needs a fresh runtime so another component's import cannot mask the problem.
				const page = await browser.newPage();
				const warnings: string[] = [];
				page.on('console', (message) => {
					if (message.type() === 'warning') warnings.push(message.text());
				});
				try {
					await page.setContent(
						method === 'hydrate'
							? '<main><!--[--><p>Hello from the library</p><!--]--></main>'
							: '<main></main>'
					);
					await page.addScriptTag({ content: code });
					const render = () =>
						page.evaluate(async () => {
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

					if (remove_init) {
						await expect(render()).rejects.toThrow('https://svelte.dev/e/invalid_bundler_config');
						// Hydration must propagate the diagnostic, not warn and recover by remounting.
						assert.deepEqual(warnings, []);
						if (method === 'hydrate') {
							assert.equal(
								await page.locator('main').innerHTML(),
								'<!--[--><p>Hello from the library</p><!--]-->'
							);
						}
					} else {
						const result = await render();
						assert.include(result.html, '<p>Hello from the library</p>');
						if (method === 'hydrate') assert.isTrue(result.reused);
						assert.isTrue(result.empty);
					}
				} finally {
					await page.close();
				}
			});
		}
	}

	for (const getter of ['get_first_child', 'get_next_sibling']) {
		test(`${getter} diagnoses missing initialization, dev: ${dev}`, async () => {
			const code = await bundle(
				`import { ${getter} } from '../../src/internal/client/dom/operations.js';
				export const read = (node) => ${getter}(node);`,
				dev
			);
			const page = await browser.newPage();
			try {
				await page.addScriptTag({ content: code });
				const error = await page.evaluate(() => {
					try {
						// @ts-expect-error defined by the bundle
						app.read(document.body);
					} catch (error) {
						return (error as Error).message;
					}
				});
				assert.include(error, 'https://svelte.dev/e/invalid_bundler_config');
				if (dev) {
					assert.include(error, 'side-effect-only imports');
					assert.include(error, 'sideEffects');
				}
			} finally {
				await page.close();
			}
		});
	}
}
