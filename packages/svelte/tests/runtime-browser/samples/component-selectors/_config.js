import { test } from '../../assert';

export default test({
	compileOptions: { experimental: { scopedComponentStyles: true } },
	test({ assert, target, window }) {
		const [first, second, member] = [...target.querySelectorAll('button')].map((el) =>
			window.getComputedStyle(el)
		);
		const [a] = target.querySelectorAll('a');
		const link = window.getComputedStyle(a);
		const [p] = target.querySelectorAll('p');
		const [section] = target.querySelectorAll('section');
		assert.equal(second.marginLeft, '10px');
		assert.equal(link.marginRight, '20px');
		assert.equal(link.marginTop, '24px');
		assert.equal(link.marginBottom, '18px');
		assert.equal(window.getComputedStyle(p).marginTop, '30px');
		assert.equal(first.paddingLeft, '12px');
		assert.equal(first.paddingRight, '14px');
		assert.equal(second.paddingTop, '16px');
		assert.equal(first.opacity, '0.75');
		assert.equal(second.opacity, '0.5');
		for (const style of [first, second, link]) {
			assert.equal(style.letterSpacing, '2px');
			assert.equal(style.wordSpacing, '3px');
		}
		assert.equal(window.getComputedStyle(section).paddingBottom, '22px');
		assert.equal(member.marginBottom, '40px');
		assert.equal(member.opacity, '1');
		for (const strong of [...target.querySelectorAll('strong')].slice(0, 2)) {
			assert.equal(window.getComputedStyle(strong).paddingBottom, '21px');
			assert.equal(window.getComputedStyle(strong).marginLeft, '23px');
		}
	}
});
