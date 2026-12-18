import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	test({ assert, window }) {
		assert.equal(window.document.head.querySelector('title'), null);
	}
});
