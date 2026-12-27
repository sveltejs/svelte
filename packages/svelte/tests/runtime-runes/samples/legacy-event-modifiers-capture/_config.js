import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<div>
			<button>click me</button>
		</div>
		<div>
			<button>click me</button>
		</div>
		<div>
			<button>click me</button>
		</div>
		<p>none 0</p>
	`,

	test({ assert, target }) {
		const buttons = target.querySelectorAll('button');

		buttons[0]?.click();
		flushSync();
		assert.htmlEqual(target.querySelector('p')?.innerHTML ?? '', 'capture 1');

		buttons[1]?.click();
		flushSync();
		assert.htmlEqual(target.querySelector('p')?.innerHTML ?? '', 'capture 2');

		buttons[2]?.click();
		flushSync();
		assert.htmlEqual(target.querySelector('p')?.innerHTML ?? '', 'bubble 3');
	}
});
