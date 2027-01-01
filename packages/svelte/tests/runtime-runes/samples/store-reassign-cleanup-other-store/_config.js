import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [edit_b, done, update_a, edit_a, update_and_switch] = target.querySelectorAll('button');
		const content = () => target.querySelector('p')?.textContent;

		// the cleanup still sees B, although $store is subscribed to A again
		flushSync(() => edit_b.click());
		flushSync(() => done.click());
		assert.deepEqual(logs.splice(0), ['save', 'B']);
		assert.equal(content(), 'A');

		// reading B in the cleanup doesn't end that subscription
		flushSync(() => update_a.click());
		assert.equal(content(), 'updated A');

		// the cleanup sees A as it was before the update that also replaced it
		flushSync(() => edit_a.click());
		flushSync(() => update_and_switch.click());
		assert.deepEqual(logs, ['save', 'updated A']);
		assert.equal(content(), 'B');
	}
});
