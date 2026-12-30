import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<button>Object</button>
		<p>Object</p>
		<p>toString Object</p>
		<p>call-1 b</p>
		<p>call-1 d</p>
		<p>c d</p>
	`,

	test({ assert, target }) {
		const button = target.querySelector('button');

		flushSync(() => button?.click());

		assert.equal(button?.textContent, 'Array');
		assert.equal(target.querySelector('p')?.textContent, 'Array');
	}
});
