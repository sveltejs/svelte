import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [with_default, empty, multi] = target.querySelectorAll('select');
		const [button] = target.querySelectorAll('button');

		// Rendering the rich option must not evaluate the async mode a second time.
		assert.deepEqual(logs, [false]);
		assert.equal(with_default.selectedIndex, 1);
		assert.equal(with_default.options[1].defaultSelected, true);
		assert.equal(empty.selectedIndex, -1);
		assert.equal(multi.selectedIndex, 1);

		empty.selectedIndex = 1;
		button.click();
		await tick();
		assert.deepEqual(logs, [false, true]);
		assert.equal(empty.multiple, true);
		assert.equal(empty.selectedIndex, 1);
		assert.equal(multi.multiple, false);
		assert.equal(multi.options[1].defaultSelected, true);
	}
});
