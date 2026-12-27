import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	test({ assert, target, hydrate }) {
		const [output] = target.querySelectorAll('output');
		const [button] = target.querySelectorAll('button');
		const br = document.createElement('br');

		// Clearing an editable output before hydration can leave just a line break.
		output.replaceChildren(br);
		hydrate();
		flushSync();

		flushSync(() => button.click());
		assert.ok(output.firstChild === br);
		assert.equal(output.innerHTML, '<br>');
	}
});
