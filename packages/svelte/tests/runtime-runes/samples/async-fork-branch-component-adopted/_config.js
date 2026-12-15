import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	// TODO The adopting batch refetches load(1) on commit, replacing request 1 with request 3.
	skip: true,
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [preload, show, reset, resolve, discard, commit] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const preloaded = '<p>1|request 1</p>';
		const adopted = '<p>0|request 2</p>';

		for (const finish of [discard, commit]) {
			for (const resolved of [true, false]) {
				preload.click();
				await tick();
				if (resolved) {
					resolve.click();
					await tick();
				}
				assert.deepEqual(logs.splice(0), [1]);

				// The real batch adopts the child, but its view of n is still 0.
				show.click();
				await tick();
				assert.htmlEqual(output.innerHTML, '');
				assert.deepEqual(logs.splice(0), [0]);

				finish.click();
				await tick();
				if (!resolved) {
					resolve.click();
					await tick();
				}
				if (finish === commit) assert.htmlEqual(output.innerHTML, preloaded);

				// Settling the adopting batch must not replace the committed fork's result.
				resolve.click();
				await tick();
				assert.htmlEqual(output.innerHTML, finish === commit ? preloaded : adopted);
				assert.deepEqual(logs, []);

				reset.click();
				await tick();
				assert.htmlEqual(output.innerHTML, '');
			}
		}
	}
});
