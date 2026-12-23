import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [form] = target.querySelectorAll('form');
		const [clear, empty] = target.querySelectorAll('button');
		const values = () => new FormData(form).getAll('field');

		assert.deepEqual(values(), ['on', 'yes', 'yes', 'yes']);
		assert.equal(new FormData(form).get('default'), 'fallback');

		flushSync(() => clear.click());
		assert.deepEqual(values(), ['on', 'on', 'on', 'on']);
		assert.equal(form.querySelectorAll('[name="field"][value]').length, 0);

		flushSync(() => empty.click());
		assert.deepEqual(values(), ['on', '', '', '']);
	}
});
