import { test } from '../../assert';

export default test({
	test({ assert, target, window }) {
		const [first, second] = target.querySelectorAll('button');
		const [other, plain] = target.querySelectorAll('i');
		const [span] = target.querySelectorAll('span');
		const [label] = target.querySelectorAll('strong');
		const style = window.getComputedStyle(first);
		assert.equal(style.paddingTop, '19px');
		assert.equal(style.paddingRight, '11px');
		assert.equal(style.marginTop, '7px');
		assert.equal(style.marginLeft, '17px');
		assert.equal(style.borderRadius, '13px');
		assert.equal(style.opacity, '0.5');
		assert.equal(window.getComputedStyle(first, '::before').content, '"disabled"');
		assert.equal(window.getComputedStyle(second).paddingTop, '11px');
		assert.equal(window.getComputedStyle(second).marginLeft, '0px');
		assert.equal(window.getComputedStyle(other).paddingTop, '19px');
		assert.equal(window.getComputedStyle(plain).padding, '11px');
		assert.equal(window.getComputedStyle(other).borderRadius, '13px');
		assert.equal(window.getComputedStyle(span).letterSpacing, '3px');
		assert.equal(window.getComputedStyle(label).wordSpacing, '5px');
		for (const el of [span, label, ...target.querySelectorAll('svelte-css-wrapper')]) {
			assert.equal(window.getComputedStyle(el).padding, '0px');
		}

		const [group] = target.querySelectorAll('#group');
		const [circle] = target.querySelectorAll('circle');
		assert.equal(window.getComputedStyle(group).opacity, '0.6');
		assert.equal(window.getComputedStyle(circle).opacity, '1');
		const wrappers = target.querySelectorAll('g[data-svelte-wrapper]');
		assert.equal(wrappers.length, 2);
		for (const el of wrappers) {
			assert.equal(window.getComputedStyle(el).opacity, '1');
		}
	}
});
