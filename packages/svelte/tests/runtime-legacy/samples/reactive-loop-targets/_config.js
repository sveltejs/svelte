import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: '<button>override</button><button>replace</button><output>BC</output>',
	test({ assert, target }) {
		const [override, replace] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => override.click());
		assert.htmlEqual(output.innerHTML, 'MANUALC');

		flushSync(() => replace.click());
		assert.htmlEqual(output.innerHTML, 'DC');
	}
});
