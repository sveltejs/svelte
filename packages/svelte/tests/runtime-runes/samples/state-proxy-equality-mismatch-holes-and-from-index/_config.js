import { test } from '../../test';

export default test({
	mode: ['client'],
	html: `<p>false -1 -1 false -1 -1 -1 -1 -1</p>`,

	// `[, 1].includes(undefined, 1)` and friends (core-js does this): a hole
	// reads as `undefined` but is not an element, an element before
	// `from_index` was never searched, and a `from_index` below `-length`
	// visits nothing. Also cover NaN on a negative-length array-like: ToLength
	// makes it empty, so its proxy value at index 0 must not warn. Finally an
	// explicit `undefined` bound converts to 0, so a proxy past it is not
	// searched and must not warn either.
	test({ assert, warnings }) {
		assert.deepEqual(warnings, []);
	}
});
