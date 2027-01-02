import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	html: `<button>0</button><p>0 (0)</p>`,

	test({ assert, target }) {
		flushSync(() => target.querySelector('button')?.click());
		assert.htmlEqual(target.innerHTML, `<button>1</button><p>1 (1)</p>`);
	}
});
