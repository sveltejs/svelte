import { flushSync } from '../../../../src/index-client.js';
import { test } from '../../test';

export default test({
	test({ assert, raf, target }) {
		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());
		raf.tick(1);

		const elements = target.querySelectorAll('div');
		assert.equal(elements.length, 2);
		for (const element of elements) {
			assert.match(element.style.transform, /^translate\(/);
		}
	}
});
