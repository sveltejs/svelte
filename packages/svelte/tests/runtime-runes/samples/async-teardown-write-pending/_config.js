import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const settled = () => new Promise((fulfil) => setTimeout(fulfil, 20)).then(tick);
		await settled();

		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '<i>0</i> 1');

		logs.length = 0;
		button.click();
		await settled();
		assert.htmlEqual(output.innerHTML, '<i>0</i> 1');

		// the second item was on screen until the promise resolved, so its attachment ran as well
		assert.deepEqual(logs, [2, 2, 1]);
	}
});
