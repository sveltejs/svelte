import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},

	html: '<button>pick</button> <button>count</button> <output>apple none   0</output>',

	async test({ assert, target }) {
		const [pick, count] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => pick.click());
		assert.htmlEqual(output.innerHTML, 'apple banana bc cherry 0');

		count.click();
		await new Promise((resolve) => setTimeout(resolve));
		flushSync();
		assert.htmlEqual(output.innerHTML, 'apple banana bc cherry 2');
	}
});
