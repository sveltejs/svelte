import { tick } from 'svelte';
import { test } from '../../test';

// A non-fork pending batch creates an outer branch offscreen and an inner branch inside it.
// An unrelated sync batch adopts the outer branch without the inner one: the inner branch must
// be kept offscreen for the pending batch rather than destroyed and re-fetched.
export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [pending, reveal_outer, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		pending.click();
		await tick();
		assert.deepEqual(logs.splice(0), ['load']);
		assert.htmlEqual(output.innerHTML, '');

		reveal_outer.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<section></section>');
		assert.deepEqual(logs.splice(0), []);

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<section><p>ready</p></section>');
		assert.deepEqual(logs.splice(0), []);
	}
});
