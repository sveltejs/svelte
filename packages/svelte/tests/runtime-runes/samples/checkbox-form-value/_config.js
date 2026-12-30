import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [form, other] = target.querySelectorAll('form');
		const [clear, empty, change_type] = target.querySelectorAll('button');
		const values = () => new FormData(form).getAll('field');

		assert.deepEqual(values(), ['on', 'yes', 'yes', 'yes']);
		assert.equal(new FormData(form).get('default'), 'fallback');

		// An unrelated update should leave a value set outside Svelte alone.
		const [, bound] = form.querySelectorAll('input');
		bound.value = 'external';
		flushSync(() => change_type.click());
		assert.deepEqual(values(), ['on', 'external', 'yes', 'yes']);
		assert.equal(new FormData(form).get('dynamic'), 'on');
		assert.equal(new FormData(form).get('default'), 'fallback');

		other.reset();
		assert.equal(new FormData(other).get('reset'), '');
		assert.equal(new FormData(other).get('hidden'), '');

		flushSync(() => clear.click());
		assert.deepEqual(values(), ['on', 'on', 'on', 'on']);
		assert.equal(form.querySelectorAll('[name="field"][value]').length, 0);

		bound.value = 'external';
		flushSync(() => change_type.click());
		assert.deepEqual(values(), ['on', 'external', 'on', 'on']);
		assert.equal(new FormData(form).get('returning'), 'on');
		assert.equal(form.querySelector('[name="returning"]')?.hasAttribute('value'), false);

		flushSync(() => empty.click());
		assert.deepEqual(values(), ['on', '', '', '']);
	}
});
