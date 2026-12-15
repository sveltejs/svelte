import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [show, a, b, discard, commit, hide] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// Read the derived before it has a tracked reader, then connect it.
		show.click();
		await tick();
		assert.deepEqual(logs.splice(0), ['start 0', 'peek 0']);

		a.click();
		b.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0');
		assert.deepEqual(logs.splice(0), ['start 1', 'start 2']);

		discard.click();
		await tick();
		assert.deepEqual(logs.splice(0), ['abort 1', 'stop 1']);

		// Commit b while another fork still has a different view of the derived.
		a.click();
		await tick();
		assert.deepEqual(logs.splice(0), ['start 1']);

		commit.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '2');
		assert.deepEqual(logs.splice(0), ['abort 0', 'stop 0']);

		discard.click();
		await tick();
		assert.deepEqual(logs.splice(0), ['abort 1', 'stop 1']);

		hide.click();
		await tick();
		assert.deepEqual(logs, ['abort 2', 'stop 2']);
	}
});
