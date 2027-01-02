import { flushSync } from 'svelte';
import { test } from '../../test';

// A line feed written as a character reference right after `<pre>` is ignored by the HTML
// parser like a literal one, so it must not show up when the text is set programmatically
export default test({
	test({ assert, target }) {
		const text = () => [...target.querySelectorAll('pre')].map((pre) => pre.textContent);

		assert.deepEqual(text(), [
			'Name: world',
			'Name: world',
			'Name: world',
			'Name: static',
			'Name: world !',
			'\nName: world',
			'Name: static'
		]);

		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());

		assert.deepEqual(text(), [
			'Name: svelte',
			'Name: svelte',
			'Name: svelte',
			'Name: static',
			'Name: svelte !',
			'\nName: svelte',
			'Name: static'
		]);
	}
});
