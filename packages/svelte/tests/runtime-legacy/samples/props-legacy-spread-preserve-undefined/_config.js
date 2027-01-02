import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [update_local, add_undefined] = target.querySelectorAll('button');
		const p = target.querySelector('p');

		assert.htmlEqual(p?.outerHTML ?? '', '<p>default</p>');

		flushSync(() => {
			update_local.click();
		});
		assert.htmlEqual(p?.outerHTML ?? '', '<p>local</p>');

		flushSync(() => {
			add_undefined.click();
		});
		assert.htmlEqual(p?.outerHTML ?? '', '<p>local</p>');
	}
});
