import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, raf, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => button.click());
		assert.deepEqual(logs, ['out 1']);
		assert.htmlEqual(output.innerHTML, '<span>1</span>');

		raf.tick(100);
		assert.htmlEqual(output.innerHTML, '');
	}
});
