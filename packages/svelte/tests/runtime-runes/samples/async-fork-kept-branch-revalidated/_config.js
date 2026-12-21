import { tick } from 'svelte';
import { test } from '../../test';

// An onscreen branch is selected by a fork, then hidden by a real batch (keeping it offscreen for the fork).
// Another real batch updates `n` read inside that branch. The fork must revalidate it (and await `load(1)`)
// before committing rather than mounting stale `0|0` while the branch was left inert.
export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [show, fork_btn, hide, update_n, resolve, commit] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		show.click();
		await tick();
		resolve.click();
		await tick();
		assert.deepEqual(logs.splice(0), ['load 0']);
		assert.htmlEqual(output.innerHTML, '<p>0|0</p>');

		fork_btn.click();
		await tick();

		hide.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '');

		update_n.click();
		await tick();
		assert.deepEqual(logs.splice(0), ['load 1']);
		assert.htmlEqual(output.innerHTML, '');

		commit.click();
		await tick();
		// Still blocked on `load 1` — must not mount stale `0|0`
		assert.htmlEqual(output.innerHTML, '');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1|1</p>');
		assert.deepEqual(logs.splice(0), []);
	}
});
