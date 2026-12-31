import { flushSync } from 'svelte';
import { test } from '../../test';

const html = `
	<button>toggle</button>
	<div></div>
	<div itemscope></div>
	<custom-element></custom-element>
	<custom-element itemscope></custom-element>
	<article></article>
	<product-card></product-card>
	<article itemscope></article>
	<article itemscope></article>
	<svg itemscope="false"></svg>
	<svg itemscope="false"></svg>
	<svg itemscope="false"></svg>
`;

export default test({
	html,
	ssrHtml: html,

	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());
		assert.htmlEqual(
			target.innerHTML,
			`
			<button>toggle</button>
			<div itemscope></div>
			<div></div>
			<custom-element itemscope></custom-element>
			<custom-element></custom-element>
			<article itemscope></article>
			<product-card itemscope></product-card>
			<article itemscope></article>
			<article itemscope></article>
			<svg itemscope="true"></svg>
			<div itemscope></div>
			<svg itemscope="true"></svg>
		`
		);

		flushSync(() => button.click());
		assert.htmlEqual(target.innerHTML, html);
	}
});
