import { tick } from 'svelte';
import { test } from '../../test';

// like #18554, but the portal target comes before the layout
export default test({
	async test({ assert, target, logs }) {
		await tick();
		assert.deepEqual(logs, ['mount one']);
		logs.length = 0;

		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		button.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '<p>two</p>');
		assert.deepEqual(
			logs.filter((log) => log.startsWith('mount')),
			['mount two']
		);
		assert.notInclude(logs, 'destroy two');
	}
});
