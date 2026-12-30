import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, window }) {
		const [output] = target.querySelectorAll('output');
		const [button] = target.querySelectorAll('button');

		assert.equal(window.getComputedStyle(output).color, 'rgb(255, 0, 0)');

		button.click();
		flushSync();
		assert.equal(window.getComputedStyle(output).color, 'rgb(0, 0, 255)');
	}
});
