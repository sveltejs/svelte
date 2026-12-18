import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	test({ assert, target, window }) {
		const [hide] = target.querySelectorAll('button');
		assert.equal(window.document.title, 'Client');
		flushSync(() => hide.click());
		assert.equal(window.document.head.querySelector('title'), null);
	}
});
