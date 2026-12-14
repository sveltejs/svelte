import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		await tick();

		const [toggle, p1, other, p2] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '');
		assert.deepEqual(logs, ['count:0', 'other:0']);

		// Start batch 2, which suspends on p1
		toggle.click();
		await tick();

		// Resume batch 2's save() continuation: mutates `count` via untrack()
		// while `active_reaction` is non-null, then suspends on p2
		p1.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '');
		assert.deepEqual(logs, ['count:0', 'other:0']);

		// Unrelated batch 3 commits while batch 2 is still waiting on p2:
		// must not prematurely re-run the `count` effect with stale count = 0
		// or skip updating `<output>` because batch 2 globally marked it DIRTY
		other.click();
		await tick();

		assert.deepEqual(logs, ['count:0', 'other:0', 'other:1']);
		assert.htmlEqual(output.innerHTML, '');

		// Resolve p2 so batch 2 commits `count = 1`
		p2.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '<p>ready</p>');
		assert.deepEqual(logs, ['count:0', 'other:0', 'other:1', 'count:1']);
	}
});
