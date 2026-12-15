import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [update, override] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '');

		flushSync(() => override.click());
		assert.htmlEqual(output.innerHTML, '');

		flushSync(() => update.click());
		// The eager read must not change the local override in the teardown's view.
		assert.htmlEqual(output.innerHTML, '<p>10/1/10</p>');

		flushSync(() => update.click());
		assert.htmlEqual(output.innerHTML, '<p>10/1/10</p><p>1/2/1</p>');

		flushSync(() => override.click());
		flushSync(() => update.click());
		assert.htmlEqual(output.innerHTML, '<p>10/1/10</p><p>1/2/1</p><p>10/3/10</p>');
	}
});
