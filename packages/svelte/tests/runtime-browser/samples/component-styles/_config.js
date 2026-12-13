import { test } from '../../assert';

export default test({
	compileOptions: { experimental: { scopedComponentStyles: true } },
	test({ assert, target, window }) {
		const [disabled, enabled, other] = target.querySelectorAll('button');
		assert.equal(window.getComputedStyle(disabled).opacity, '0.5');
		assert.equal(window.getComputedStyle(enabled).opacity, '1');
		assert.equal(window.getComputedStyle(disabled, '::before').content, '"unavailable"');
		assert.equal(window.getComputedStyle(other, '::before').content, 'none');
		const spans = target.querySelectorAll('span');
		const [first, second] = target.querySelectorAll('strong');
		assert.equal(window.getComputedStyle(first).color, 'rgb(255, 0, 0)');
		assert.equal(window.getComputedStyle(second).color, 'rgb(0, 128, 0)');
		assert.equal(window.getComputedStyle(spans[3]).color, 'rgb(0, 0, 255)');
		const size = parseFloat(window.getComputedStyle(target).fontSize);
		for (const span of spans) {
			assert.equal(window.getComputedStyle(span).fontSize, `${size * 2}px`);
		}
	}
});
