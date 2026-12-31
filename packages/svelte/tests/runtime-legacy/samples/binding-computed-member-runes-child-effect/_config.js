import { flushSync } from 'svelte';
import { test } from '../../test';

// like `binding-member-runes-child-effect`, but the key (or something that it depends on)
// comes from the object that is mutated
export default test({
	compileOptions: {
		// `runes: false` hides some of the reads inside `$.untrack`
		runes: undefined
	},

	test({ assert, target }) {
		flushSync();

		assert.deepEqual(
			Array.from(target.querySelectorAll('p'), (p) => p.textContent),
			[
				'select: updated',
				'imported: updated',
				'local: updated',
				'callback: 1',
				'store: updated',
				'groups: updated',
				'rows: updated',
				'objects: updated',
				'destructured: updated',
				'keys: updated',
				'nested: updated',
				'counts: 1',
				'form: updated',
				'form store: updated',
				'defaults: updated',
				'sums: 2',
				'fallbacks: 6',
				'indirect: updated'
			]
		);
	}
});
