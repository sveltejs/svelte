import { assert, it } from 'vitest';
import { compile } from 'svelte/compiler';

it('returns the module script as it was parsed', () => {
	const { ast } = compile(
		`<script module>console.log('hello');</script>
<script>
	import { obj } from './obj.js';
	obj.count = 1;
</script>`,
		{ modernAst: true }
	);

	assert.equal(ast.module?.content.body.length, 1);
});
