import { test } from '../../test';

export default test({
	// The server checks length before the iterator, unlike the client.
	mode: ['client', 'server'],
	compileOptions: { dev: true },
	html: '<p>iterated</p>',
	ssrHtml: '<p>empty</p>'
});
