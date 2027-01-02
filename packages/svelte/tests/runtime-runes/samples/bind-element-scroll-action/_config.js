import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, window, logs }) {
		const [div] = target.querySelectorAll('div');
		const [output] = target.querySelectorAll('output');
		const [section] = target.querySelectorAll('section');

		assert.equal(section.scrollTop, 50);

		for (const y of [137, 140]) {
			div.scrollTop = y;
			flushSync(() => div.dispatchEvent(new window.Event('scroll')));
			assert.equal(div.scrollTop, 100);
			assert.equal(output.textContent, '100');
		}

		assert.deepEqual(logs, [0, 100]);
	}
});
