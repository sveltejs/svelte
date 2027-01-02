import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<button>change first key</button>
		<button>replace object, same key</button>
		<button>change second key</button>
		<input value="initial" />
		<input value="sequence" />
		<input value="array" />
		<input value="object" />
	`,
	test({ assert, target }) {
		const [first, same, second] = target.querySelectorAll('button');
		const [input, sequence, array, object] = target.querySelectorAll('input');

		flushSync(() => same.click());
		assert.equal(target.querySelectorAll('input')[0], input);
		assert.equal(target.querySelectorAll('input')[1], sequence);
		assert.notEqual(target.querySelectorAll('input')[2], array);
		assert.notEqual(target.querySelectorAll('input')[3], object);

		flushSync(() => first.click());
		assert.notEqual(target.querySelector('input'), input);
		assert.equal(target.querySelectorAll('input')[1], sequence);

		const next = target.querySelector('input');
		flushSync(() => second.click());
		assert.notEqual(target.querySelector('input'), next);
		assert.notEqual(target.querySelectorAll('input')[1], sequence);
	}
});
