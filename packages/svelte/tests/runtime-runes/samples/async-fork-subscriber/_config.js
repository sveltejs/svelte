import { tick } from 'svelte';
import { test } from '../../test';

// https://github.com/sveltejs/svelte/issues/19265
export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [start, discard, commit, notify] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.deepEqual(logs.splice(0), ['start 0', 'load 0']);

		start.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0');
		assert.deepEqual(logs.splice(0), ['start 1', 'load 1']);

		notify.click();
		await tick();
		assert.deepEqual(logs.splice(0), ['load 0']);

		discard.click();
		await tick();
		assert.deepEqual(logs.splice(0), ['stop 1']);

		start.click();
		await tick();
		commit.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1');
		assert.deepEqual(logs, ['start 1', 'load 1', 'stop 0']);
	}
});
