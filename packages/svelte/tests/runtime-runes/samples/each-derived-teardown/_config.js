import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [other, hide, show] = target.querySelectorAll('button');
		const [ul] = target.querySelectorAll('ul');
		const [p] = target.querySelectorAll('p');

		flushSync(() => other.click());
		for (let i = 0; i < 3; i++) {
			flushSync(() => hide.click());
			assert.htmlEqual(p.innerHTML, 'shown = b,c');
			assert.htmlEqual(ul.innerHTML, '<li>b</li><li>c</li>');

			flushSync(() => show.click());
			assert.htmlEqual(p.innerHTML, 'shown = a,b,c');
			assert.htmlEqual(ul.innerHTML, '<li>a</li><li>b</li><li>c</li>');
		}
	}
});
