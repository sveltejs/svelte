import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [increment, remove, hide] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(
			output.innerHTML,
			`
				<p>row 1, count is 0</p>
				<p>row 2, count is 0</p>
				<p>if block, count is 0</p>
			`
		);

		assert.throws(() => {
			flushSync(() => remove.click());
		}, /out failed/);

		assert.htmlEqual(
			output.innerHTML,
			`
				<p>row 2, count is 0</p>
				<p>if block, count is 0</p>
			`
		);

		assert.throws(() => {
			flushSync(() => hide.click());
		}, /out failed/);

		assert.htmlEqual(output.innerHTML, '<p>row 2, count is 0</p>');

		flushSync(() => increment.click());
		assert.htmlEqual(output.innerHTML, '<p>row 2, count is 1</p>');
	}
});
