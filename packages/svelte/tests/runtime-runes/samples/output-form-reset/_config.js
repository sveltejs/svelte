import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],
	test({ assert, target }) {
		const [form] = target.querySelectorAll('form');
		const [add, other] = target.querySelectorAll('button');
		const [count, total, editable] = target.querySelectorAll('output');
		const text = count.firstChild;

		editable.append(document.createElement('br'), 'note');
		flushSync(() => add.click());
		assert.ok(count.firstChild === text);
		assert.equal(editable.innerHTML, '1<br>note');
		assert.equal(count.value, '1');
		assert.equal(count.defaultValue, '1');

		form.reset();
		assert.equal(count.value, '1');

		flushSync(() => add.click());
		assert.equal(count.value, '2');
		assert.equal(total.value, 'Total: 2');

		count.value = 'temporary';
		count.defaultValue = '';
		form.reset();
		assert.equal(count.value, '');

		// Updating a sibling must not undo the browser's reset.
		flushSync(() => other.click());
		assert.equal(count.value, '');

		flushSync(() => add.click());
		assert.equal(count.value, '3');
		assert.equal(count.defaultValue, '3');
	}
});
