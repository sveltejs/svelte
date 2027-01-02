import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	async test({ assert, target, hydrate }) {
		const [input] = target.querySelectorAll('input');
		const [div] = target.querySelectorAll('div');
		input.scrollLeft = 30;
		div.scrollTop = 120;
		hydrate();
		await tick();
		await tick();
		const [output] = target.querySelectorAll('output');
		assert.equal(target.querySelector('input'), input);
		assert.equal(input.scrollLeft, 30);
		assert.equal(div.scrollTop, 120);
		assert.equal(output.textContent, '30, 120');
	}
});
