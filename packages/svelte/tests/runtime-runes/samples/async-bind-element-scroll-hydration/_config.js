import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	async test({ assert, target, hydrate }) {
		const [div] = target.querySelectorAll('div');
		div.scrollTop = 120;
		hydrate();
		await tick();
		await tick();
		const [output] = target.querySelectorAll('output');
		assert.deepEqual([div.scrollTop, output.textContent], [120, '120']);
	}
});
