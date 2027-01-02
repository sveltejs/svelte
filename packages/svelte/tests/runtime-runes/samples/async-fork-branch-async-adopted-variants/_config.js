import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	// TODO The adopting batch refetches load(1) on commit, replacing request 1 with request 3.
	skip: true,
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [preload, show, fork_b, reset, resolve, discard_a, commit_a, commit_b] =
			target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const preloaded = '<p>c</p><section>1|request 1</section>';
		const adopted = '<p>c</p><section>0|request 2</section>';

		for (const reveal of [show, fork_b]) {
			for (const finish of [discard_a, commit_a]) {
				for (const resolved of [true, false]) {
					preload.click();
					if (resolved) {
						resolve.click();
						await tick();
					}
					assert.deepEqual(logs.splice(0), ['c', 1]);

					// The adopting batch can't see the fork's results yet, so it loads its own.
					reveal.click();
					await tick();
					assert.htmlEqual(output.innerHTML, '');
					assert.deepEqual(logs.splice(0), ['c', 0]);

					finish.click();
					await tick();
					if (!resolved) {
						resolve.click();
						await tick();
					}
					if (finish === commit_a) assert.htmlEqual(output.innerHTML, preloaded);

					// Let any outstanding requests finish, including an unwanted refetch of n = 1.
					resolve.click();
					await tick();
					if (reveal === fork_b) {
						assert.htmlEqual(output.innerHTML, finish === commit_a ? preloaded : '');
						commit_b.click();
						await tick();
					}
					assert.htmlEqual(output.innerHTML, finish === commit_a ? preloaded : adopted);
					assert.deepEqual(logs, []);

					reset.click();
					await tick();
					assert.htmlEqual(output.innerHTML, '');
				}
			}
		}
	}
});
