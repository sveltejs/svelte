import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [change, revive] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const div = output.firstElementChild;
		assert.htmlEqual(output.innerHTML, '<div>old</div>');

		change.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<div>old</div>');

		revive.click();
		await tick();
		assert.equal(output.firstElementChild, div);
		assert.htmlEqual(output.innerHTML, '<div>new</div>');
	}
});
