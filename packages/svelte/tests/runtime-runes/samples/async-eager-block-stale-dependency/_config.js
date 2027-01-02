import { tick } from 'svelte';
import { test } from '../../test';

// Once the first effect cleared `item`, the block no longer reads `open`. The second effect's write must not
// re-run it, or the attachment's teardown would see the first effect's write
export default test({
	async test({ assert, target, logs, errors }) {
		await tick();
		const [clear] = target.querySelectorAll('button');

		clear.click();
		await tick();

		assert.equal(target.querySelectorAll('span').length, 0);
		assert.deepEqual(logs, ['one']);
		assert.deepEqual(errors, []);
	}
});
