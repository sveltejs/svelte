import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [increment_a, show, increment_b] = target.querySelectorAll('button');

		// a batch is pending...
		increment_a.click();
		await tick();

		// ...while another one mounts the child, which runs the derived in its view, and commits
		// while the boundary inside the child is still loading, so it stays linked
		show.click();
		await tick();

		const [, , , , toggle, log] = target.querySelectorAll('button');
		const [, p] = target.querySelectorAll('p');
		assert.htmlEqual(p.innerHTML, 'false false 0');

		// a later batch reads the derived in its own view
		increment_b.click();
		await tick();
		assert.htmlEqual(p.innerHTML, 'false false 1');

		// the handler must get the copy that the template shows
		toggle.click();
		await tick();
		assert.htmlEqual(p.innerHTML, 'false true 1');

		log.click();
		assert.deepEqual(logs, ['runs 1']);
	}
});
