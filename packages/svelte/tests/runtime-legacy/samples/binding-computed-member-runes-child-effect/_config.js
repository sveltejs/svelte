import { flushSync } from 'svelte';
import { test } from '../../test';

// like `binding-member-runes-child-effect`, but the object that is mutated
// is also read inside a computed key
export default test({
	compileOptions: {
		// `runes: false` hides some of the reads inside `$.untrack`
		runes: undefined
	},

	test({ assert, target }) {
		flushSync();

		assert.htmlEqual(
			target.innerHTML,
			`
				<p>imported: updated</p>
				<p>local: updated</p>
				<p>callback: 1</p>
				<p>store: updated</p>
				<p>groups: updated</p>
				<p>rows: updated</p>
				<p>objects: updated</p>
				<p>destructured: updated</p>
				<p>keys: updated</p>
				<p>nested: updated</p>
				<p>counts: 1</p>
			`
		);
	}
});
