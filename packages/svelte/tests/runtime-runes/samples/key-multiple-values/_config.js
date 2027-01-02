// Also exercise the mode check when legacy components are bundled.
import 'svelte/internal/flags/legacy';
import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [same, zero, reference, fn] = target.querySelectorAll('button');
		const [output, single] = target.querySelectorAll('output');

		flushSync(() => same.click());
		assert.equal(target.querySelector('output'), output);
		assert.equal(target.querySelectorAll('output')[1], single);
		flushSync(() => zero.click());
		assert.equal(target.querySelector('output'), output);

		flushSync(() => reference.click());
		const next = target.querySelector('output');
		assert.notEqual(next, output);
		assert.notEqual(target.querySelectorAll('output')[1], single);
		flushSync(() => same.click());
		assert.equal(target.querySelector('output'), next);
		flushSync(() => fn.click());
		assert.notEqual(target.querySelector('output'), next);
	}
});
