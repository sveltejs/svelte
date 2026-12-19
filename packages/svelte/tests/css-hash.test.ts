import { assert, describe, it } from 'vitest';
import { compile } from 'svelte/compiler';

const source = '<div class="foo"></div><style>.foo { color: red; }</style>';

describe('cssHash', () => {
	it('is independent of the checkout location for components outside rootDir', () => {
		const roots = ['/Users/alice/project', '/home/runner/work/project', 'C:\\work\\project'];
		const styles = roots.map((root) => {
			return compile(source, {
				filename: `${root}/packages/ui/Button.svelte`,
				rootDir: `${root}/apps/web`
			}).css?.code;
		});

		assert.equal(styles[0], styles[1]);
		assert.equal(styles[0], styles[2]);
	});

	const filenames = [
		['', '/Component.svelte', 'Component.svelte'],
		['/', '/project/Button.svelte', 'project/Button.svelte'],
		['/project/app', '/project/ui/Button.svelte', '../ui/Button.svelte'],
		['/project/app//', '/project/ui/Button.svelte', '../ui/Button.svelte'],
		['/project/app//', '/project/app//Button.svelte', 'Button.svelte'],
		['/project/app/', '/project/app/Button.svelte', 'Button.svelte'],
		['/project/Button.svelte', '/project/Button.svelte', ''],
		['/project/app/.', '/project/ui/Button.svelte', '/project/ui/Button.svelte'],
		['/project/app/..', '/project/ui/Button.svelte', '/project/ui/Button.svelte'],
		['/project//app', '/project/ui/Button.svelte', '/project/ui/Button.svelte'],
		['/project/app', '/project/ui/../Button.svelte', '../ui/../Button.svelte'],
		['/project/app', '/project/application/Button.svelte', '../application/Button.svelte'],
		['/project/app', '//server/share/Button.svelte', '//server/share/Button.svelte'],
		['/', '//server/share/Button.svelte', '//server/share/Button.svelte'],
		['//', '/project/ui/Button.svelte', '/project/ui/Button.svelte'],
		['C://project/app', 'C:/project/ui/Button.svelte', 'C:/project/ui/Button.svelte'],
		['//server/share//app', '//server/share/ui/Button.svelte', '//server/share/ui/Button.svelte'],
		['C:\\project\\app', 'C:\\project\\ui\\Button.svelte', '../ui/Button.svelte'],
		['C:\\project\\app', 'c:\\project\\ui\\Button.svelte', '../ui/Button.svelte'],
		['C:\\project\\app', 'c:\\project\\app\\Button.svelte', 'Button.svelte'],
		['//server/share/app', '//server/share/ui/Button.svelte', '../ui/Button.svelte'],
		['\\\\SERVER\\Share\\app', '\\\\server\\share\\ui\\Button.svelte', '../ui/Button.svelte'],
		['//SERVER/Share/app', '//server/share/app/Button.svelte', 'Button.svelte'],
		['//server/share', '//server/share-more/Button.svelte', '//server/share-more/Button.svelte'],
		['//server/share/app', '//server/other/ui/Button.svelte', '//server/other/ui/Button.svelte'],
		['C:/project/app', 'D:/project/ui/Button.svelte', 'D:/project/ui/Button.svelte'],
		['/project/app', 'Button.svelte', 'Button.svelte'],
		['src', 'src/Button.svelte', 'Button.svelte']
	];

	for (const [rootDir, filename, expected] of filenames) {
		it(`passes ${expected} to cssHash for ${filename} with rootDir ${rootDir}`, () => {
			compile(source, {
				rootDir,
				filename,
				cssHash({ filename }) {
					assert.equal(filename, expected);
					return 'svelte-test';
				}
			});
		});
	}

	const valid = ['svelte-xyz', 'foo', '_foo', '-foo', '--foo', 'föö', 'a1-b_2'];

	for (const name of valid) {
		it(`accepts "${name}"`, () => {
			const { css } = compile(source, { cssHash: () => name });
			assert.include(css?.code, `.foo.${name}`);
		});
	}

	const invalid: Array<[string, unknown]> = [
		['a leading digit', '2nhsez'],
		['a hyphen and a leading digit', '-2nhsez'],
		['a lone hyphen', '-'],
		['an empty string', ''],
		['a space', 'svelte xyz'],
		['a dot', 'svelte.xyz'],
		['a non-string', false]
	];

	for (const [description, name] of invalid) {
		it(`rejects a class name with ${description}`, () => {
			assert.throws(
				() => compile(source, { cssHash: () => name as string }),
				/^Invalid compiler option: cssHash/
			);
		});
	}

	it('does not call cssHash without a <style> block', () => {
		assert.doesNotThrow(() => compile('<div></div>', { cssHash: () => '2nhsez' }));
	});
});
