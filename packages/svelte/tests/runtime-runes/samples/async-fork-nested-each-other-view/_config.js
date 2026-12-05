import { tick } from 'svelte';
import { test } from '../../test';

// A fork creates an `{#if}` branch, and inside it (on the each block's first run) an item that shows the fork's
// value of it. A real batch reveals the branch without the item, which is kept for the fork, and another one adopts
// the item with a different value: it must not show what the fork rendered while its own `load(0)` is pending
export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [fork, outer, list, resolve, commit, discard, reset] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		for (const finish of [discard, commit]) {
			try {
				fork.click();
				resolve.click();
				await tick();
				assert.deepEqual(logs.splice(0), ['load 1']);
				assert.htmlEqual(output.innerHTML, '');

				outer.click();
				await tick();
				assert.htmlEqual(output.innerHTML, '<span></span>');

				list.click();
				await tick();
				assert.htmlEqual(output.innerHTML, '<span></span>');
				assert.deepEqual(logs.splice(0), ['load 0']);

				resolve.click();
				await tick();
				assert.htmlEqual(output.innerHTML, '<span><b>0|0</b></span>');
				// The real batch's list came after the fork's, so it replaces it in the fork's view as well. Currently,
				// the fork's own run of the item's expression is outdated then, and it loads `0` again rather than using
				// the result that was just committed — tolerated here, not required
				const reloads = logs.splice(0);
				assert.ok(reloads.length <= 1 && reloads.every((line) => line === 'load 0'), `${reloads}`);

				resolve.click();
				finish.click();
				await tick();
				assert.htmlEqual(output.innerHTML, '<span><b>0|0</b></span>');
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
