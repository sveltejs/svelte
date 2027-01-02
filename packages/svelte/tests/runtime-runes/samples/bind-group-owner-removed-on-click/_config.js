import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, window }) {
		const [, basic] = target.querySelectorAll('input');
		const [clear, preselect] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// Simulate browser click order: click flips checked and flushes, then change fires.
		basic.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
		flushSync();
		basic.dispatchEvent(new window.Event('change', { bubbles: true }));
		flushSync();

		assert.equal(target.querySelectorAll('input').length, 1);
		assert.equal(basic.checked, true);
		assert.htmlEqual(output.innerHTML, 'basic');

		// Surviving checkbox still tracks in-place selection pruning after the first checkbox unmounts.
		flushSync(() => preselect.click());
		flushSync(() => clear.click());
		flushSync(() => preselect.click());
		flushSync(() => basic.click());
		assert.htmlEqual(output.innerHTML, 'extra,basic');
	}
});
