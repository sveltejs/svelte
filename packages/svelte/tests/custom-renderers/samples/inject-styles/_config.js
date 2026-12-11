import { flushSync } from 'svelte';
import { test } from '../../test';
import { injected } from './_renderer';

export default test({
	test({ assert, target, serialize }) {
		flushSync();
		assert.match(
			serialize(target),
			/^<foreign-root><p class="svelte-[a-z0-9]+">one<\/p> <p class="svelte-[a-z0-9]+">two<\/p><\/foreign-root>$/
		);
		assert.equal(injected.length, 2);
		assert.equal(injected[0].hash, injected[1].hash);
		assert.match(injected[0].hash, /^svelte-[a-z0-9]+$/);
		assert.include(injected[0].code, `.${injected[0].hash}`);
		assert.include(injected[0].code, 'color:red');
		assert.notEqual(injected[0].node, injected[0].root);
		assert.equal(injected[0].root.type, 'fragment');
		assert.equal(injected[0].root, injected[1].root);
		injected.length = 0;
	}
});
