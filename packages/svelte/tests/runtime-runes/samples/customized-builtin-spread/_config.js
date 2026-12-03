import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],
	test({ assert, target }) {
		const [explicit, spread, updateBtn, clearBtn] = target.querySelectorAll('button');
		const select = target.querySelector('select');
		const selectedSpan = target.querySelector('#selected');

		assert.equal(explicit.textContent, 'hello');
		assert.equal(spread.textContent, 'hello');
		assert.equal(select?.selectedIndex, 1);
		assert.equal(selectedSpan?.textContent, '2');

		updateBtn.click();
		flushSync();
		assert.equal(explicit.textContent, 'world');
		assert.equal(spread.textContent, 'world');

		clearBtn.click();
		flushSync();
		assert.equal(explicit.textContent, 'cleared');
		assert.equal(spread.textContent, 'cleared');
	}
});
