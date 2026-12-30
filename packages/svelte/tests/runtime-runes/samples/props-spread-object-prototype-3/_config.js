import { test } from '../../test';

export default test({
	// spreading on the server only looks at own properties
	mode: ['client'],
	html: `
		<p>thing x Thing</p>
		<p>thing x Thing</p>
	`
});
