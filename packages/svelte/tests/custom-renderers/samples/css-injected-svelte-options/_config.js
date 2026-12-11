import { test } from '../../test';

export default test({
	test({ assert, target, serialize }) {
		assert.match(serialize(target), /^<p class="svelte-[a-z0-9]+">hello<\/p>$/);
	}
});
