import { flushSync } from 'svelte';
import { ok, test } from '../../test';

export default test({
	test({ assert, raf, target }) {
		const [btn] = target.querySelectorAll('button');

		flushSync(() => btn.click());

		const div = target.querySelector('div');
		ok(div);

		raf.tick(50);
		assert.equal(div.style.backgroundImage, 'url("data:image/png;base64,AAAA")');
		assert.equal(div.style.opacity, '0.5');
	}
});
