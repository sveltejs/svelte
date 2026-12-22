import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();

		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(
			output.innerHTML,
			`
				<p>hello</p>
				<p>1 world</p>
			`
		);
	}
});
