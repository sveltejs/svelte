import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, window }) {
		const [input] = target.querySelectorAll('input');
		const [select, copy] = target.querySelectorAll('select');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => input.click());
		assert.equal(input.checked, true);
		assert.equal(select.options[0].selected, true);
		assert.equal(copy.options[0].selected, true);

		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, 'a, b');
		assert.equal(select.options[1].selected, true);

		select.focus();
		select.options[1].selected = false;
		flushSync(() => select.dispatchEvent(new window.Event('change')));
		assert.htmlEqual(output.innerHTML, 'a');
		assert.equal(input.checked, true);

		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, 'a, b');
		assert.equal(select.options[1].selected, true);
	}
});
