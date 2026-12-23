import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	transformError: () => 'oops',

	async test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		const [increment, reset] = target.querySelectorAll('button');
		assert.htmlEqual(output.innerHTML, '<button>reset</button> failed 0');

		increment.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<button>reset</button> failed 1');

		reset.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'content');
	}
});
