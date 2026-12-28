import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		const both = /** @type {HTMLButtonElement} */ (target.querySelector('#both'));
		const inc_b = /** @type {HTMLButtonElement} */ (target.querySelector('#b'));
		const inc_count = /** @type {HTMLButtonElement} */ (target.querySelector('#count'));

		assert.htmlEqual(output.innerHTML, '<p id="pre">1/0</p><p id="tpl">0:0</p><p id="blk">0:0</p>');

		// Parent and inner root dependency change in the same flush
		flushSync(() => both.click());
		assert.htmlEqual(
			output.innerHTML,
			'<p id="pre">2/1</p><p id="tpl">0:0</p><p id="blk">1:0,1</p>'
		);

		// Subsequent updates to the detached roots continue working
		flushSync(() => inc_b.click());
		assert.htmlEqual(
			output.innerHTML,
			'<p id="pre">3/2</p><p id="tpl">0:0</p><p id="blk">1:0,1,2</p>'
		);

		flushSync(() => inc_count.click());
		flushSync(() => inc_count.click());
		assert.htmlEqual(
			output.innerHTML,
			'<p id="pre">3/2</p><p id="tpl">2:0,1,2</p><p id="blk">1:0,1,2</p>'
		);
	}
});
