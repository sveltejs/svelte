import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	test({ assert, target, hydrate }) {
		const [input] = target.querySelectorAll('input');
		input.scrollLeft = 120;
		hydrate();
		flushSync();
		const [output] = target.querySelectorAll('output');
		assert.equal(target.querySelector('input'), input);
		assert.deepEqual([input.scrollLeft, output.textContent], [120, '120']);
	}
});
