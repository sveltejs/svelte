import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	compileOptions: { experimental: { scopedComponentStyles: true } },

	test({ assert, target, window }) {
		function check_attributes() {
			for (const wrapper of target.querySelectorAll('svelte-css-wrapper, g')) {
				for (const attr of wrapper.attributes) {
					if (attr.name.startsWith('data-svelte-') && attr.name !== 'data-svelte-component') {
						assert.equal(attr.value, '');
					}
				}
			}
			assert.equal(target.innerHTML.includes('private-token-do-not-publish'), false);
		}
		check_attributes();
		const [span] = target.querySelectorAll('span');
		const style = window.getComputedStyle(span);
		assert.equal(style.color, 'rgb(255, 0, 0)');
		assert.equal(style.fontSize, '20px');
		assert.equal(style.marginLeft, '10px');
		assert.equal(style.marginRight, '12px');
		assert.equal(style.paddingLeft, '14px');
		assert.equal(style.paddingRight, '16px');
		assert.equal(style.paddingTop, '18px');
		const [circle] = target.querySelectorAll('circle');
		assert.equal(window.getComputedStyle(circle).fill, 'rgb(255, 0, 0)');
		const [button] = target.querySelectorAll('button');
		button.click();
		flushSync();
		check_attributes();
		assert.equal(style.marginLeft, '0px');
		assert.equal(style.marginRight, '0px');
		assert.equal(style.paddingLeft, '0px');
		assert.equal(style.paddingRight, '0px');
		assert.equal(style.paddingTop, '0px');
	}
});
