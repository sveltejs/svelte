import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [start, navigate, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		start.click();
		await tick();
		navigate.click();
		await tick();

		// the portal remains until the promise resolves, so its content has to work
		assert.htmlEqual(output.innerHTML, 'inline portal <p>true false 0</p><p>idle</p>');
		assert.deepEqual(logs.splice(0), ['mount inline', 'mount portal']);

		resolve.click();
		await tick();
		await tick();
		assert.htmlEqual(output.innerHTML, 'inline <p>true true 1</p><p>loaded</p>');
		assert.deepEqual(logs, ['destroy portal']);
	}
});
