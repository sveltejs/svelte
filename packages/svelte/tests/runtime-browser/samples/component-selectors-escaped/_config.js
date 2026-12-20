import { test } from '../../assert';

export default test({
	compileOptions: { experimental: { scopedComponentStyles: true } },
	test({ assert, target, window }) {
		const spans = target.querySelectorAll('span');
		assert.equal(spans.length, 2);
		for (const span of spans) {
			assert.equal(window.getComputedStyle(span).marginLeft, '17px');
			assert.equal(window.getComputedStyle(span).paddingLeft, '19px');
		}
	}
});
