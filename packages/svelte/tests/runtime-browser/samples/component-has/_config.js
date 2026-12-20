import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	compileOptions: { experimental: { scopedComponentStyles: true } },
	test({ assert, target, window }) {
		const [first, second, third] = [...target.querySelectorAll('aside')].map((el) =>
			window.getComputedStyle(el)
		);
		const [section] = target.querySelectorAll('section');
		assert.equal(first.paddingLeft, '10px');
		assert.equal(first.borderRadius, '6px');
		assert.equal(first.paddingRight, '12px');
		assert.equal(first.marginBottom, '11px');
		assert.equal(second.paddingLeft, '10px');
		assert.equal(second.paddingRight, '0px');
		assert.equal(second.marginBottom, '0px');
		assert.equal(third.paddingLeft, '0px');
		assert.equal(third.marginLeft, '4px');
		assert.equal(third.marginRight, '7px');
		assert.equal(first.marginTop, '0px');
		assert.equal(window.getComputedStyle(section).marginTop, '9px');

		const [next] = target.querySelectorAll('p');
		assert.equal(window.getComputedStyle(next).paddingLeft, '17px');
		assert.equal(window.getComputedStyle(next).paddingRight, '0px');

		const [toggle, enabled] = target.querySelectorAll('button');
		assert.equal(window.getComputedStyle(enabled).paddingTop, '16px');
		toggle.click();
		flushSync();
		assert.equal(first.paddingLeft, '0px');
		assert.equal(first.borderRadius, '0px');
		assert.equal(first.paddingRight, '0px');
		assert.equal(first.marginLeft, '4px');
		assert.equal(first.marginBottom, '0px');
	}
});
