import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	test({ assert, target, window, hydrate }) {
		const { head } = window.document;
		head.insertAdjacentHTML('afterbegin', '<title>Host</title>');
		flushSync(() => hydrate());
		assert.htmlEqual(head.innerHTML, '<title>Page</title>');

		const [hide] = target.querySelectorAll('button');
		flushSync(() => hide.click());
		assert.htmlEqual(head.innerHTML, '<title>Host</title>');
	}
});
