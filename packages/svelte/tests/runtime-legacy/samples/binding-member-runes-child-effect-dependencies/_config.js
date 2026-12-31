import { flushSync } from 'svelte';
import { test } from '../../test';

// an effect that writes to a binding should run again when there is something else to write to,
// i.e. when the object or the key changes
export default test({
	compileOptions: {
		runes: undefined
	},

	test({ assert, target }) {
		const [locale, replace] = target.querySelectorAll('button');
		const text = () => Array.from(target.querySelectorAll('p'), (p) => p.textContent);

		flushSync();
		assert.deepEqual(text(), [
			'rows: updated, ',
			'texts: updated, ',
			'local: updated, ',
			'replaced: updated'
		]);

		flushSync(() => locale.click());
		assert.deepEqual(text(), [
			'rows: updated, updated',
			'texts: updated, updated',
			'local: updated, updated',
			'replaced: updated'
		]);

		flushSync(() => replace.click());
		assert.deepEqual(text(), [
			'rows: , updated',
			'texts: updated, updated',
			'local: updated, updated',
			'replaced: updated'
		]);
	}
});
