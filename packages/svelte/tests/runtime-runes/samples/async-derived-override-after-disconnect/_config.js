import { tick, settled } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		await tick();
		await settled();
		const [mount, query, ready, disconnect, finish, change] = target.querySelectorAll('button');
		for (const button of [mount, query, ready, disconnect]) {
			button.click();
			await tick();
			await tick();
		}
		const [section] = target.querySelectorAll('section');
		const [override, read] = section.querySelectorAll('button');
		override.click();
		await tick();
		read.click();
		assert.deepEqual(logs, ['key-a', 'override']);
		finish.click();
		await settled();
		change.click();
		await settled();
		read.click();
		assert.deepEqual(logs, ['key-a', 'override', 'key-b']);
	}
});
