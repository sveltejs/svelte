import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [mutate, override, recompute, edit_draft, append_row] = target.querySelectorAll('button');
		const [output, identity] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '0:0:true:1:0:initial');
		assert.equal(identity.textContent, '0:true');

		flushSync(() => mutate.click());
		assert.htmlEqual(output.innerHTML, '1:1:true:1:1:initial');

		flushSync(() => override.click());
		assert.htmlEqual(output.innerHTML, '10:20:true:1:1:initial');

		flushSync(() => mutate.click());
		assert.htmlEqual(output.innerHTML, '11:21:true:1:2:initial');

		flushSync(() => recompute.click());
		assert.htmlEqual(output.innerHTML, '5:10:true:1:5:initial');
		assert.equal(identity.textContent, '5:true');

		flushSync(() => mutate.click());
		assert.htmlEqual(output.innerHTML, '6:11:true:1:6:initial');

		flushSync(() => edit_draft.click());
		assert.htmlEqual(output.innerHTML, '6:11:true:1:6:edited');

		flushSync(() => append_row.click());
		assert.htmlEqual(output.innerHTML, '6:11:true:1:6:edited');
	}
});
