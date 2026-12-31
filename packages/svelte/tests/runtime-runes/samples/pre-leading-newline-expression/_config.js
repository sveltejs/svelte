import { flushSync } from 'svelte';
import { test } from '../../test';

// The newline immediately after `<pre>` is ignored by the HTML parser,
// so it must not show up when the text is set programmatically either
export default test({
	test({ assert, target }) {
		const text = () => [...target.querySelectorAll('pre')].map((pre) => pre.textContent);

		assert.deepEqual(text(), [
			'  hello world\n',
			'  hello static\n',
			'  hello world !\n',
			'\n  hello world\n',
			'\n  hello world\n',
			'\n  hello static\n',
			'hello world\n'
		]);

		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());

		assert.deepEqual(text(), [
			'  hello svelte\n',
			'  hello static\n',
			'  hello svelte !\n',
			'\n  hello svelte\n',
			'\n  hello svelte\n',
			'\n  hello static\n',
			'hello svelte\n'
		]);
	}
});
