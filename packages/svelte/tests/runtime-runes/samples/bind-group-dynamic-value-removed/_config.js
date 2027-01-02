import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, window }) {
		const [a] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		assert.equal(a.checked, true);
		assert.htmlEqual(output.innerHTML, 'a');

		a.checked = false;
		a.dispatchEvent(new window.Event('input', { bubbles: true }));
		a.dispatchEvent(new window.Event('change', { bubbles: true }));
		flushSync();

		assert.equal(target.querySelectorAll('input').length, 1);
		assert.htmlEqual(output.innerHTML, '');
	}
});
