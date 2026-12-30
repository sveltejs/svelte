import { flushSync } from 'svelte';
import { test } from '../../test';

// a runes component that writes to a binding or calls a callback in an effect should not
// depend on the object that its legacy parent mutates as a result
export default test({
	test({ assert, target }) {
		flushSync();

		assert.htmlEqual(
			target.innerHTML,
			`
				<p>imported: updated</p>
				<p>local: updated</p>
				<p>nested: updated</p>
				<p>callback: updated</p>
				<p>objects: updated</p>
				<p>strings: updated</p>
				<p>destructured: updated</p>
				<p>deep: updated</p>
			`
		);
	}
});
