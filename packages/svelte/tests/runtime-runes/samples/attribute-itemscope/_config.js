import { flushSync } from 'svelte';
import { test } from '../../test';

const html = (/** @type {boolean} */ on, /** @type {boolean} */ off) => `
	<div class="literal"></div>
	<div class="off"${off ? ' itemscope=""' : ''}></div>
	<div class="on"${on ? ' itemscope=""' : ''}></div>
	<div class="spread-off"${off ? ' itemscope=""' : ''}></div>
	<div class="spread-on"${on ? ' itemscope=""' : ''}></div>
	<div class="dynamic-off"${off ? ' itemscope=""' : ''}></div>
	<div class="dynamic-on"${on ? ' itemscope=""' : ''}></div>
	<custom-element class="custom-literal"></custom-element>
	<custom-element class="custom-off"${off ? ' itemscope=""' : ''}></custom-element>
	<custom-element class="custom-on"${on ? ' itemscope=""' : ''}></custom-element>
	<custom-element class="custom-spread-off"${off ? ' itemscope=""' : ''}></custom-element>
	<custom-element class="custom-spread-on"${on ? ' itemscope=""' : ''}></custom-element>
	<custom-element class="custom-mixed"${off ? ' itemscope=""' : ''}></custom-element>
	<custom-element class="custom-spread-mixed"${off ? ' itemscope=""' : ''}></custom-element>
`;

// `itemscope` is a boolean attribute without a DOM property in browsers,
// so `false` has to remove it rather than set `itemscope="false"`
export default test({
	get props() {
		return { on: true, off: false };
	},

	html: html(true, false),
	ssrHtml: html(true, false),

	test({ assert, component, target }) {
		component.on = false;
		component.off = true;
		flushSync();
		assert.htmlEqual(target.innerHTML, html(false, true));

		component.on = true;
		component.off = false;
		flushSync();
		assert.htmlEqual(target.innerHTML, html(true, false));
	}
});
