import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, errors }) {
		await tick();
		assert.htmlEqual(target.innerHTML, 'first failed <p>left: 1</p>');
		assert.equal(errors.length, 1);
	}
});
