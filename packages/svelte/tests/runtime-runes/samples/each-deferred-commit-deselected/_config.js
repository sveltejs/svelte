import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, raf, logs }) {
		const [hide, show] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const [b] = output.querySelectorAll('b');

		flushSync(() => hide.click());
		assert.htmlEqual(output.innerHTML, '<p><b>a</b></p><span><em>x</em></span>');
		assert.deepEqual(logs, []);

		flushSync(() => show.click());
		raf.tick(500);
		assert.equal(target.querySelector('b'), b);
		assert.htmlEqual(output.innerHTML, '<p><b>a</b><b>b</b></p><span><i>!</i></span>');
		assert.deepEqual(logs, ['empty']);
	}
});
