import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	skip_initial_flushSync: true,
	test({ assert, errors }) {
		assert.throws(flushSync, /effect_update_depth_exceeded/);
		assert.ok(errors.length > 0);
	}
});
