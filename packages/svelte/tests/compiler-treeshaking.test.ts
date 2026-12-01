import { fileURLToPath } from 'node:url';
import { assert, it } from 'vitest';
import { rollup } from 'rollup';
import virtual from '@rollup/plugin-virtual';
import { nodeResolve } from '@rollup/plugin-node-resolve';

const compiler = fileURLToPath(new URL('../src/compiler/index.js', import.meta.url));

/** Bundles the given exports of `svelte/compiler`, leaving dependencies as external imports */
async function bundle(names: string[]) {
	const build = await rollup({
		input: 'entry',
		plugins: [
			virtual({ entry: `export { ${names.join(', ')} } from ${JSON.stringify(compiler)};` }),
			// only needed for `#compiler/*` subpath imports
			nodeResolve()
		],
		external: (id) => /^[^.#/]/.test(id) && id !== 'entry' && !/^[a-z]:[\\/]/i.test(id),
		// an unused dependency is dropped, as it would be if it declared `"sideEffects": false`,
		// so that one only remains in the output if our own code holds on to it
		treeshake: { moduleSideEffects: 'no-external' },
		onwarn(warning, warn) {
			if (warning.code !== 'CIRCULAR_DEPENDENCY') warn(warning);
		}
	});

	const { output } = await build.generate({});
	return output[0].imports;
}

it('does not pull the a11y data into a bundle that only parses and prints', async () => {
	const imports = await bundle(['parse', 'parseCss', 'print']);

	// guards against the test passing because nothing was bundled
	assert.include(imports, 'acorn');

	assert.notInclude(imports, 'aria-query');
	assert.notInclude(imports, 'axobject-query');
});

it('keeps the a11y data when compiling', async () => {
	const imports = await bundle(['compile']);

	assert.include(imports, 'aria-query');
	assert.include(imports, 'axobject-query');
});
