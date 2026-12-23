import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},

	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');

		assert.throws(() => {
			flushSync(() => button.click());
		}, /^oops\n\n\tin \$effect\n\tin Child\.svelte\n\tin main\.svelte\n$/);
	}
});
