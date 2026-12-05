import { tick } from 'svelte';
import { test } from '../../test';

// An update that is still pending (it awaits `gate()`) creates item 2 offscreen, in its view of the world
// (`label = 'b'`). An unrelated update (it writes `list`, the pending one writes `extra`) commits the each block
// without the item, which keeps it offscreen for the pending update, and another one adds it. That update
// re-validates the item in its own view rather than showing what the pending update rendered
export default test({
	mode: ['client'],
	async test({ assert, target }) {
		const [pending, reorder, add_2, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		pending.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>0a</p><p>1a</p>');

		reorder.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1a</p><p>0a</p>');

		add_2.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1a</p><p>0a</p><p>2a</p>');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1b</p><p>0b</p><p>2b</p>');
	}
});
