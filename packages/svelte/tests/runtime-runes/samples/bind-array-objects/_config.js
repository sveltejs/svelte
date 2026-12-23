import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, window }) {
		const [a, b] = target.querySelectorAll('input');
		const [select] = target.querySelectorAll('select');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => a.click());
		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, 'edited');

		flushSync(() => b.click());
		assert.htmlEqual(output.innerHTML, 'edited, b');

		select.focus();
		select.options[1].selected = false;
		flushSync(() => select.dispatchEvent(new window.Event('change')));
		assert.htmlEqual(output.innerHTML, 'edited');
	}
});
