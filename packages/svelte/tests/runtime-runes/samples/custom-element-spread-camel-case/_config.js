import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	test({ assert, target }) {
		const [element] = target.querySelectorAll('camel-case-element');
		const [button] = target.querySelectorAll('button');

		// accessKey is overridden, tabIndex is inherited
		assert.equal(element.textContent, 'a');
		assert.equal(element.hasAttribute('accesskey'), false);
		assert.equal(element.getAttribute('tabindex'), '-1');

		flushSync(() => button.click());

		assert.equal(element.textContent, '');
		assert.equal(element.hasAttribute('tabindex'), false);
	}
});
