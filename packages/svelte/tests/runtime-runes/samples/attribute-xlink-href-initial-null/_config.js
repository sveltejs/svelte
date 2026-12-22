import { test } from '../../test';

export default test({
	html: '<svg><use></use></svg>',

	test({ assert, target }) {
		const [use] = target.querySelectorAll('use');
		assert.equal(use.hasAttributeNS('http://www.w3.org/1999/xlink', 'href'), false);
	}
});
