import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<div>
			<button>dispatch</button>
		</div>
		<p>false none</p>
	`,

	test({ assert, target }) {
		const button = target.querySelector('button');
		const event = new Event('touchstart', { bubbles: true, cancelable: true });
		button?.dispatchEvent(event);
		flushSync();

		assert.htmlEqual(target.querySelector('p')?.innerHTML ?? '', 'true bubble');
	}
});
