import { tick } from 'svelte';
import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		// a control named `getRootNode` shadows the form's own method
		const [form] = target.querySelectorAll('form');
		const [output] = target.querySelectorAll('output');

		form.focus();
		await tick();
		assert.equal(output.textContent, 'true');

		form.blur();
		await tick();
		assert.equal(output.textContent, 'false');
	}
});
