import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [show, finish] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '0');
		show.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1');

		finish.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0');
		const [p] = target.querySelectorAll('p');
		assert.htmlEqual(p.innerHTML, 'Hello Ada');
	}
});
