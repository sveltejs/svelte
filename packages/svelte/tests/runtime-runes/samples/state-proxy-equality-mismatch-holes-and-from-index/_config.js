import { test } from '../../test';

export default test({
	mode: ['client'],
	html: `<p>false -1 -1</p>`,

	// `[, 1].includes(undefined, 1)` and friends (core-js does this): a hole
	// reads as `undefined` but is not an element, and an element before
	// `from_index` was never searched. Neither is a proxy/raw mismatch.
	test({ assert, warnings }) {
		assert.deepEqual(warnings, []);
	}
});
