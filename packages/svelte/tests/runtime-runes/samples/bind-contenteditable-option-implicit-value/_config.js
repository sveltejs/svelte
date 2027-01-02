import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [p] = target.querySelectorAll('p');
		const options = [...target.querySelectorAll('option')];

		const check = () => {
			assert.deepEqual(
				options.map((o) => o.textContent),
				['Normal', 'NORMAL']
			);
			assert.include(p.textContent ?? '', '<option>Normal</option><option>NORMAL</option>');
		};

		check();

		// the content belongs to the binding, so state changes don't rewrite the option's text
		flushSync(() => button.click());
		check();
	}
});
