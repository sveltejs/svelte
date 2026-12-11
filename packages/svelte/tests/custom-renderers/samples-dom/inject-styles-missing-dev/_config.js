import { test } from '../../test-dom.test';

export default test({
	compileOptions: { dev: true },
	warnings: [
		'A component with `<style>` was rendered using a custom renderer that does not implement `injectStyles`. The styles will be ignored'
	],
	test({ assert, target, serialize }) {
		assert.match(
			serialize(target),
			/^<foreign-root><p class="svelte-[a-z0-9]+">styled<\/p> <p class="svelte-[a-z0-9]+">styled<\/p><\/foreign-root>$/
		);
	}
});
