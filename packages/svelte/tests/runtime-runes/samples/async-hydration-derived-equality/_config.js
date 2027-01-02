import { tick, settled } from 'svelte';
import { test } from '../../test';

// https://github.com/sveltejs/svelte/issues/20243
export default test({
	mode: ['hydrate'],
	props: { browser: true },
	server_props: { browser: false },

	async test({ assert, target, mod, logs }) {
		const [query, id] = target.querySelectorAll('button');
		query.click();
		await tick();

		mod.first.resolve();
		await tick();
		await tick();
		assert.deepEqual(logs, ['key-a']);

		mod.second.resolve();
		await settled();
		assert.deepEqual(logs, ['key-a']);

		id.click();
		await settled();
		assert.deepEqual(logs, ['key-a', 'key-b']);
	}
});
