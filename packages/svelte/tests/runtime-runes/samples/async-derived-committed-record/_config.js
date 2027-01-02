import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [increment, show] = target.querySelectorAll('button');

		// a batch is pending...
		increment.click();
		await tick();

		// ...while another one mounts the child, which runs the derived in its view, and commits
		show.click();
		await tick();

		const [, , , toggle, log] = target.querySelectorAll('button');
		const [, p] = target.querySelectorAll('p');
		assert.htmlEqual(p.innerHTML, 'false false');

		// the handler must get the copy that the template shows
		toggle.click();
		await tick();
		assert.htmlEqual(p.innerHTML, 'false true');

		log.click();
		assert.deepEqual(logs, ['runs 1']);
	}
});
