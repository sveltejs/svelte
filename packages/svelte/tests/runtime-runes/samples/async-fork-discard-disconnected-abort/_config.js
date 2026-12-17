import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [discard, connect] = target.querySelectorAll('button');
		for (const connected of [false, true]) {
			if (connected) {
				connect.click();
				await tick();
			}
			discard.click();
			assert.deepEqual(logs.splice(0), [
				[false, true, false],
				[false, true]
			]);
		}
	}
});
