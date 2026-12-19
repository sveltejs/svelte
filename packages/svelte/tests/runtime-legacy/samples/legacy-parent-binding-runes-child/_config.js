import { flushSync } from 'svelte';
import { ok, test } from '../../test';

export default test({
	// GH#16715 mutations made by a runes component must notify a legacy
	// parent's binding even when another runes component sits in between
	test({ assert, target, window }) {
		const input = target.querySelector('input');
		ok(input);

		input.value = 'hello';
		input.dispatchEvent(new window.Event('input'));
		flushSync();

		assert.htmlEqual(
			target.innerHTML,
			`
			<div><input>My text</div>
			<span>Output: hello</span>
			`
		);
	}
});
