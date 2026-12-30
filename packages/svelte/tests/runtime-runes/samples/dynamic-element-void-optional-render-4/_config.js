import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},
	// on the server the content of void elements is never rendered, so `get_snippet` must not be called
	mode: ['server', 'async-server'],
	html: '<input>'
});
