import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [first, second, same, mutation] = target.querySelectorAll('button');
		let [primitive, object] = target.querySelectorAll('output');

		flushSync(() => same.click());
		assert.equal(target.querySelector('output'), primitive);
		flushSync(() => first.click());
		assert.notEqual(target.querySelector('output'), primitive);
		[primitive] = target.querySelectorAll('output');
		flushSync(() => second.click());
		assert.notEqual(target.querySelector('output'), primitive);
		assert.htmlEqual(target.querySelectorAll('output')[0].innerHTML, '1, 1');

		flushSync(() => mutation.click());
		assert.notEqual(target.querySelectorAll('output')[1], object);
		assert.htmlEqual(target.querySelectorAll('output')[1].innerHTML, '1');
	}
});
