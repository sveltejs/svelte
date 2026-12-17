import { tick } from 'svelte';
import { test } from '../../test';

// An async const uses the script runner. Keeping its first run alive would
// buffer the replacement forever, waiting for a result that never comes.
export default test({
	async test({ assert, target }) {
		const [show, increment] = target.querySelectorAll('button');

		show.click();
		await tick();
		assert.equal(target.querySelector('p'), null);

		increment.click();
		await tick();
		assert.equal(target.querySelector('p')?.textContent, '1');
	}
});
