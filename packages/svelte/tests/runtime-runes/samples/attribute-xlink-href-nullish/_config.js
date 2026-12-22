import { flushSync } from 'svelte';
import { test } from '../../test';

const XLINK = 'http://www.w3.org/1999/xlink';

export default test({
	test({ assert, target }) {
		const [button_null, button_undefined, button_set] = target.querySelectorAll('button');
		const [use] = target.querySelectorAll('use');

		assert.equal(use.getAttributeNS(XLINK, 'href'), '#icon');
		assert.equal(use.getAttributeNS(XLINK, 'title'), '#icon');
		assert.equal(use.getAttribute('href'), '#sibling');

		flushSync(() => button_null.click());
		assert.equal(use.hasAttributeNS(XLINK, 'href'), false);
		assert.equal(use.hasAttributeNS(XLINK, 'title'), false);
		assert.equal(use.getAttribute('href'), '#sibling');

		flushSync(() => button_set.click());
		assert.equal(use.getAttributeNS(XLINK, 'href'), '#other');
		assert.equal(use.getAttributeNS(XLINK, 'title'), '#other');
		assert.equal(use.getAttribute('href'), '#sibling');

		flushSync(() => button_undefined.click());
		assert.equal(use.hasAttributeNS(XLINK, 'href'), false);
		assert.equal(use.hasAttributeNS(XLINK, 'title'), false);
		assert.equal(use.getAttribute('href'), '#sibling');
	}
});
