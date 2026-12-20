import { test } from '../../assert';

export default test({
	compileOptions: { experimental: { scopedComponentStyles: true } },
	test({ assert, target, window }) {
		const [first, second] = target.querySelectorAll('button');
		const [other, plain] = target.querySelectorAll('i');
		const [span] = target.querySelectorAll('span');
		const [direct, nested, label, top] = target.querySelectorAll('strong');
		const style = window.getComputedStyle(first);
		assert.equal(style.paddingTop, '19px');
		assert.equal(style.paddingRight, '11px');
		assert.equal(style.marginTop, '7px');
		assert.equal(style.marginLeft, '17px');
		assert.equal(style.borderRadius, '13px');
		assert.equal(style.opacity, '0.5');
		assert.equal(style.marginRight, '9px');
		assert.equal(style.borderBottomWidth, '8px');
		assert.equal(window.getComputedStyle(other).marginRight, '9px');
		assert.equal(window.getComputedStyle(plain).marginRight, '15px');
		assert.equal(window.getComputedStyle(second).marginBottom, '27px');
		assert.equal(window.getComputedStyle(second).borderTopWidth, '6px');
		assert.equal(window.getComputedStyle(other).opacity, '1');
		assert.equal(window.getComputedStyle(first, '::before').content, '"disabled"');
		assert.equal(window.getComputedStyle(second).paddingTop, '11px');
		assert.equal(window.getComputedStyle(second).marginLeft, '0px');
		assert.equal(window.getComputedStyle(other).paddingTop, '19px');
		assert.equal(window.getComputedStyle(plain).padding, '11px');
		assert.equal(window.getComputedStyle(other).borderRadius, '13px');
		assert.equal(window.getComputedStyle(span).letterSpacing, '3px');
		assert.equal(window.getComputedStyle(label).wordSpacing, '5px');
		assert.equal(window.getComputedStyle(span).marginTop, '12px');
		assert.equal(window.getComputedStyle(direct).outlineOffset, '0px');
		assert.equal(window.getComputedStyle(top).marginTop, '7px');
		assert.equal(window.getComputedStyle(top).marginBottom, '5px');
		assert.equal(window.getComputedStyle(direct).marginBottom, '8px');
		assert.equal(window.getComputedStyle(nested).outlineOffset, '0px');
		assert.equal(window.getComputedStyle(top).outlineOffset, '23px');
		assert.equal(window.getComputedStyle(top).paddingLeft, '11px');
		assert.equal(window.getComputedStyle(nested).paddingLeft, '0px');
		assert.equal(style.paddingLeft, '4px');
		assert.equal(style.flexGrow, '4');
		assert.equal(window.getComputedStyle(top).flexGrow, '4');
		assert.equal(window.getComputedStyle(direct).flexGrow, '0');
		assert.equal(window.getComputedStyle(direct).paddingLeft, '0px');
		assert.equal(window.getComputedStyle(span).paddingLeft, '6px');
		for (const el of [nested, label, ...target.querySelectorAll('svelte-css-wrapper')]) {
			assert.equal(window.getComputedStyle(el).paddingTop, '0px');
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
