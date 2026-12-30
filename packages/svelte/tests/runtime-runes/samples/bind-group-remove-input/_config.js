import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `<button>remove all</button><input type="checkbox" value="a"><input type="checkbox" value="b"><input type="checkbox" value="c"><output>a,b,c</output>`,
	ssrHtml: `<button>remove all</button><input checked="" type="checkbox" value="a"><input checked="" type="checkbox" value="b"><input checked="" type="checkbox" value="c"><output>a,b,c</output>`,

	test({ assert, target }) {
		const button = target.querySelector('button');

		button.click();
		flushSync();

		assert.equal(target.querySelectorAll('input').length, 0);
		assert.htmlEqual(target.querySelector('output').innerHTML, '');
	}
});
