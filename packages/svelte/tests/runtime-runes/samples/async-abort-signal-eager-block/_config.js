import { tick } from 'svelte';
import { test } from '../../test';

// Each write in an effect re-runs the block eagerly, which aborts the signal of the run it replaces
export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [trigger] = target.querySelectorAll('button');

		trigger.click();
		await tick();

		assert.htmlEqual(target.querySelector('span')?.outerHTML ?? '', '<span>data-2</span>');
		assert.deepEqual(logs, ['aborted', 0, 'aborted', 1]);
	}
});
