import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<button>+1</button>
		<p slot="foo">0</p>
	`,

	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [p] = target.querySelectorAll('p');

		button.click();
		flushSync();

		assert.htmlEqual(
			target.innerHTML,
			`
			<button>+1</button>
			<p slot="foo">1</p>
		`
		);

		p.click();
		assert.deepEqual(logs, [1]);
	}
});
