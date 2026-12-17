import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import * as path from 'node:path';
import { compile } from 'svelte/compiler';
import { assert, onTestFinished, test, vi } from 'vitest';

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
	// Each bundle needs a fresh runtime so another component's import cannot initialize it.
	const { window } = new JSDOM('', { runScripts: 'outside-only' });
	onTestFinished(() => window.close());
	const warn = vi.fn();
	window.console.warn = warn;
	const app = window.eval(`${outputFiles[0].text}\napp`);
	return { app, document: window.document, warn };
}

for (const dev of [false, true]) {
	for (const method of ['mount', 'hydrate']) {
		for (const remove_init of [false, true]) {
			test(`${method}, dev: ${dev}, removed initialization: ${remove_init}`, async () => {
				const { app, document, warn } = await bundle(
					`
						import { ${method}, unmount } from 'svelte';
						import App from './App.svelte';
						export const render = (target) => ${method}(App, { target });
						export { unmount };
					`,
					dev,
					remove_init
				);

				const target = document.body;
				const html = '<!--[--><p>Hello from the library</p><!--]-->';
				if (method === 'hydrate') target.innerHTML = html;

				if (remove_init) {
					// Hydration must propagate the diagnostic, not warn and recover by remounting.
					assert.throws(() => app.render(target), 'https://svelte.dev/e/invalid_bundler_config');
					assert.isEmpty(warn.mock.calls);
					if (method === 'hydrate') assert.equal(target.innerHTML, html);
				} else {
					const original = target.querySelector('p');
					const instance = app.render(target);
					assert.include(target.innerHTML, '<p>Hello from the library</p>');
					if (method === 'hydrate') {
						assert.isTrue(
							target.querySelector('p') === original,
							'hydration should reuse the paragraph'
						);
					}
					await app.unmount(instance);
					assert.equal(target.innerHTML, '');
				}
			});
		}
	}

	for (const getter of ['get_first_child', 'get_next_sibling']) {
		test(`${getter} diagnoses missing initialization, dev: ${dev}`, async () => {
			const { app, document } = await bundle(
				`import { ${getter} } from '../../src/internal/client/dom/operations.js';
				export const read = (node) => ${getter}(node);`,
				dev
			);
			const error = assert.throws(
				() => app.read(document.body),
				'https://svelte.dev/e/invalid_bundler_config'
			);
			if (dev) {
				assert.include(error.message, 'side-effect-only imports');
				assert.include(error.message, 'sideEffects');
			}
		});
	}
}
