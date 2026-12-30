import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [show, next, a, b, finish] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		show.click();
		await tick();
		next.click();
		await tick();
		a.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '2');

		finish.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1');
		const [p] = target.querySelectorAll('p');
		assert.htmlEqual(p.innerHTML, 'A');

		b.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0');
		assert.htmlEqual(p.innerHTML, 'B');
	}
});
