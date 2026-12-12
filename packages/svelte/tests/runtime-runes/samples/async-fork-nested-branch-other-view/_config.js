import { tick } from 'svelte';
import { test } from '../../test';

// A fork creates an `{#if}` branch, and inside it (on the inner block's first run) a branch that shows the fork's
// `n`. A real batch reveals the outer branch without the inner one, which is kept for the fork, and another one
// reveals the inner branch, with a different `n`: it must not show what the fork rendered while its own `push(0)`
// is pending. Afterwards, the fork is discarded or committed — with its own result, which it doesn't fetch again
export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [fork, outer, inner, resolve, commit, discard, reset] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		for (const finish of [discard, commit]) {
			try {
				fork.click();
				resolve.click();
				await tick();
				assert.deepEqual(logs.splice(0), ['push 1']);
				assert.htmlEqual(output.innerHTML, '');

				outer.click();
				await tick();
				assert.htmlEqual(output.innerHTML, '<section></section>');

				inner.click();
				await tick();
				assert.htmlEqual(output.innerHTML, '<section></section>');
				assert.deepEqual(logs.splice(0), ['push 0']);

				resolve.click();
				await tick();
				assert.htmlEqual(output.innerHTML, '<section>0|0</section>');

				finish.click();
				await tick();
				assert.htmlEqual(
					output.innerHTML,
					finish === commit ? '<section>1|1</section>' : '<section>0|0</section>'
				);
				assert.deepEqual(logs.splice(0), []);

				reset.click();
				await tick();
				assert.htmlEqual(output.innerHTML, '');
			} catch (e) {
				/** @type {Error} */ (e).message =
					`${finish === commit ? 'commit' : 'discard'}: ${/** @type {Error} */ (e).message}`;
				throw e;
			}
		}
	}
});
