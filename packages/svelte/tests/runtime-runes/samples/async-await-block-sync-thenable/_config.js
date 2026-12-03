import { settled, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		await tick();
		const button = /** @type {HTMLButtonElement} */ (target.querySelector('button'));
		button.click();
		await settled();
		assert.htmlEqual(target.innerHTML, '<button>Open</button><p>cached</p><output>child</output>');
	}
});
