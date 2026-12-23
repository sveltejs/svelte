import { test } from '../../test';

export default test({
	mode: ['client'],
	html: `<p>false</p>`,

	// the fix for holes and `from_index` must not silence the mismatch the
	// patch exists to report
	warnings: [
		'Reactive `$state(...)` proxies and the values they proxy have different identities. Because of this, comparisons with `array.includes(...)` will produce unexpected results'
	]
});
