import { test } from '../../test';

export default test({
	withoutNormalizeHtml: true,
	csp: { nonce: 'abc123' },
	script_hashes: []
});
