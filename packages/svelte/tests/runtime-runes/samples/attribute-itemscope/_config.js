import { flushSync } from 'svelte';
import { test } from '../../test';

const html = `
	<button>toggle</button>
	<div></div>
	<div itemscope></div>
	<custom-element></custom-element>
	<custom-element itemscope></custom-element>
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
		`
		);

		flushSync(() => button.click());
		assert.htmlEqual(target.innerHTML, html);
	}
});
