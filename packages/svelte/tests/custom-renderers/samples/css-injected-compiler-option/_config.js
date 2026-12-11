import { test } from '../../test';

export default test({
	// with `css: 'injected'`, a custom renderer without `injectStyles` drops the styles silently in prod, while scoping still works
	compileOptions: {
		css: 'injected'
	},
	test({ assert, target, serialize }) {
		assert.match(serialize(target), /^<p class="svelte-[a-z0-9]+">hello<\/p>$/);
	}
});
