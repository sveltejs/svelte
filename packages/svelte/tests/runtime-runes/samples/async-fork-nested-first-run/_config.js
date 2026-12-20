import { tick } from 'svelte';
import { test } from '../../test';

// A fork creates an outer branch offscreen and an inner branch inside it on the inner block's first run.
// Revealing outer without inner must keep the inner branch offscreen for the fork rather than destroying
// it and forcing it to be re-created when the fork commits.
export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [fork_btn, reveal_outer, commit] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		fork_btn.click();
		await tick();
		assert.deepEqual(logs.splice(0), ['render']);
		assert.htmlEqual(output.innerHTML, '');

		reveal_outer.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<div></div>');
		assert.deepEqual(logs.splice(0), []);

		commit.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<div><span>hi</span></div>');
		assert.deepEqual(logs.splice(0), []);
	}
});
