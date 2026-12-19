import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { rollup } from 'rollup';
import virtual from '@rollup/plugin-virtual';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import { compile } from 'svelte/compiler';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

/** @type {import('rollup').Plugin} */
const resolve_svelte = {
	name: 'resolve-svelte',
	resolveId(importee) {
		if (importee.startsWith('svelte')) {
			const entry = pkg.exports[importee.replace('svelte', '.')];
			return path.resolve(entry.browser ?? entry.default);
		}
	}
};

const shared_node_resolve = nodeResolve({
	exportConditions: ['production', 'import', 'browser', 'default']
});

/** @type {Map<string, import('rollup').RollupCache['modules'][number]>} */
const cached_modules = new Map();

/**
 * @param {string} entry
 * @param {Partial<import('rollup').RollupOptions>} [options]
 */
async function bundle_chunk(entry, options) {
	const bundle = await rollup({
		...options,
		input: '__entry__',
		cache: { modules: [...cached_modules.values()] },
		plugins: [
			virtual({
				__entry__: entry
			}),
			resolve_svelte,
			shared_node_resolve
		],
		onwarn: (warning, handle) => {
			if (warning.code !== 'EMPTY_BUNDLE' && warning.code !== 'CIRCULAR_DEPENDENCY') {
				handle(warning);
			}
		}
	});

	if (bundle.cache) {
		for (const mod of bundle.cache.modules) {
			if (!mod.id.includes('__entry__')) {
				cached_modules.set(mod.id, mod);
			}
		}
	}

	const { output } = await bundle.generate({});
	await bundle.close();

	if (output.length > 1) {
		throw new Error('errr what');
	}

	return output[0];
}

/**
 * @param {string} entry
 */
async function bundle_code(entry) {
	return (await bundle_chunk(entry)).code.trim();
}

let failed = false;

// eslint-disable-next-line no-console
console.group('checking treeshakeability');

/** @type {Array<{ subpackage: string; type: string; resolved: string }>} */
const subpackage_entries = [];

for (const key in pkg.exports) {
	// special cases
	if (key === './compiler') continue;
	if (key === './internal') continue;
	if (key === './internal/disclose-version') continue;
	if (key === './internal/flags/legacy') continue;
	if (key === './internal/flags/tracing') continue;
	if (key === './internal/flags/custom-renderer') continue;
	if (key === './internal/init-operations') continue;

	for (const type of ['browser', 'default']) {
		if (!pkg.exports[key][type]) continue;

		subpackage_entries.push({
			subpackage: path.join(pkg.name, key),
			type,
			resolved: path.resolve(pkg.exports[key][type])
		});
	}
}

// Fast path: bundle all side-effect-free entry points at once. If the combined
// bundle is empty, every individual entry is treeshakeable; otherwise fall back
// to checking each entry individually to pinpoint the culprit(s).
const combined_code = await bundle_code(
	subpackage_entries.map(({ resolved }) => `import ${JSON.stringify(resolved)};`).join('\n')
);

if (combined_code === '') {
	for (const { subpackage, type } of subpackage_entries) {
		// eslint-disable-next-line no-console
		console.error(`✅ ${subpackage} (${type})`);
	}
} else {
	for (const { subpackage, type, resolved } of subpackage_entries) {
		const code = await bundle_code(`import ${JSON.stringify(resolved)}`);

		if (code === '') {
			// eslint-disable-next-line no-console
			console.error(`✅ ${subpackage} (${type})`);
		} else {
			// eslint-disable-next-line no-console
			console.error(code);
			// eslint-disable-next-line no-console
			console.error(`❌ ${subpackage} (${type})`);
			failed = true;
		}
	}
}

const client_main = path.resolve(pkg.exports['.'].browser);
const bundle = await bundle_code(
	// Use all features which contain hydration code to ensure it's treeshakeable
	compile(
		`
<svelte:options runes />
<script>
	import { mount } from ${JSON.stringify(client_main)}; mount();
	let foo;
</script>

<svelte:head><title>hi</title></svelte:head>
<input bind:value={foo} />

<a href={foo} class={foo}>a</a>
<a {...foo}>a</a>
<svelte:component this={foo} />
<svelte:element this={foo} />
<C {foo} />

{#if foo}
{/if}
{#each foo as bar}
{/each}
{#await foo}
{/await}
{#key foo}
{/key}
{#snippet x()}
{/snippet}

{@render x()}
{@html foo}
	`,
		{ filename: 'App.svelte' }
	).js.code
);

/**
 * Asserts that the specified strings are absent from the bundle
 * @param {string} case_name
 * @param {string[]} strings
 */
function check_bundle(case_name, ...strings) {
	for (const string of strings) {
		const index = bundle.indexOf(string);
		if (index >= 0) {
			// eslint-disable-next-line no-console
			console.error(`❌ ${case_name} not treeshakeable`);
			failed = true;

			let lines = bundle.slice(index - 500, index + 500).split('\n');
			const target_line = lines.findIndex((line) => line.includes(string));
			// mark the failed line
			lines = lines
				.map((line, i) => (i === target_line ? `> ${line}` : `| ${line}`))
				.slice(target_line - 5, target_line + 6);
			// eslint-disable-next-line no-console
			console.error('The first failed line:\n' + lines.join('\n'));
			return;
		}
	}
	// eslint-disable-next-line no-console
	console.error(`✅ ${case_name} treeshakeable`);
}

check_bundle('Hydration code', 'hydrate_node', 'hydrate_next');
check_bundle('Legacy code', 'component_context.l');
check_bundle('$inspect.trace', `'CreatedAt'`);
check_bundle(
	'Custom renderer code',
	'push_renderer',
	'renderer_cannot_cross',
	'sync_shared_containers'
);
check_bundle(
	'Async-only code',
	'function async_expression',
	'function increment_pending',
	'batch.get_record(derived)',
	'deferred.reject(OBSOLETE)',
	'deferred.promise.then(d.resolve, d.reject)',
	'rebases.delete(batch)',
	'forks.set(batch, run)',
	'rebases.add(',
	'#decrement_queued = true',
	'this.local_pending_count += d',
	'let view_cache'
);

{
	// Tools that only parse or print (formatters, linters) should not have to bundle the data
	// behind the a11y checks. Dependencies are left external and treated as free of side effects,
	// so one is only imported by the output if our own code holds on to it
	const compiler = path.resolve(pkg.exports['./compiler'].default);
	const { imports } = await bundle_chunk(
		`export { parse, parseCss, print } from ${JSON.stringify(compiler)}`,
		{
			external: (id) => /^[^.#/]/.test(id) && id !== '__entry__' && !path.isAbsolute(id),
			treeshake: { moduleSideEffects: 'no-external' }
		}
	);

	const a11y = imports.filter((id) => id === 'aria-query' || id === 'axobject-query');

	if (!imports.includes('acorn')) {
		// eslint-disable-next-line no-console
		console.error('❌ Parser bundle is missing its dependencies, so the a11y check is meaningless');
		failed = true;
	} else if (a11y.length > 0) {
		// eslint-disable-next-line no-console
		console.error(`❌ A11y data not treeshakeable when only parsing (imports ${a11y.join(', ')})`);
		failed = true;
	} else {
		// eslint-disable-next-line no-console
		console.error('✅ A11y data treeshakeable when only parsing');
	}
}

if (failed) {
	// eslint-disable-next-line no-console
	console.error('Full bundle at', path.resolve('scripts/_bundle.js'));
	fs.writeFileSync('scripts/_bundle.js', bundle);
}

// eslint-disable-next-line no-console
console.groupEnd();

if (failed) {
	process.exit(1);
}
