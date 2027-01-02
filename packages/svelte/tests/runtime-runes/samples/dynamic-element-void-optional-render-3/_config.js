import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},
	test({ assert, target, logs, warnings }) {
		assert.deepEqual(logs, ['read']);
		assert.deepEqual(warnings, []);

		flushSync(() => target.querySelector('button')?.click());

		assert.deepEqual(logs, ['read', 'read']);
		assert.deepEqual(warnings, [
			'`<svelte:element this="input">` is a void element — it cannot have content'
		]);
	}
});
