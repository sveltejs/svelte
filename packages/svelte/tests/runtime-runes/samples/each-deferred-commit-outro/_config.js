import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, raf, logs }) {
		const [hide, show] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const [p] = output.querySelectorAll('p');
		const [span] = output.querySelectorAll('span');
		const [kbd] = p.querySelectorAll('kbd');

		// Don't commit deferred each updates while the parent branch is outroing.
		flushSync(() => hide.click());
		assert.htmlEqual(p.innerHTML, '<kbd>a</kbd>');
		assert.htmlEqual(span.innerHTML, '<em>x</em>');
		assert.deepEqual(logs, []);

		// Reversing the outro must apply the changes without another write to their inputs.
		flushSync(() => show.click());
		raf.tick(500);
		assert.equal(p.querySelector('kbd'), kbd);
		assert.htmlEqual(p.innerHTML, '<kbd>a</kbd><kbd>b</kbd>');
		assert.htmlEqual(span.innerHTML, '<i>empty</i>');
		assert.deepEqual(logs, ['empty']);
	}
});
