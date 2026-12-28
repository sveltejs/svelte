import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [saved, empty] = target.querySelectorAll('input');
		const [button] = target.querySelectorAll('button');

		assert.equal(saved.value, 'saved');
		assert.equal(empty.value, '');

		button.click();
		flushSync();
		assert.equal(saved.value, 'original');
		assert.equal(empty.value, 'original');
	}
});
