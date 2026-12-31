import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [run, commit, finish] = target.querySelectorAll('button');
		assert.deepEqual(logs.splice(0), ['init', 'pre', 'init', 'pre', 'mount', 'mount']);

		// The batch that throws is blocked and hides a write from another pending batch.
		run.click();
		await tick();
		assert.deepEqual(logs.splice(0), [
			'throw once',
			'destroy',
			'throw persistent',
			'destroy',
			'once',
			'persistent'
		]);
		const [once, persistent] = target.querySelectorAll('output');
		assert.htmlEqual(once.innerHTML, 'once');
		assert.htmlEqual(persistent.innerHTML, 'persistent');

		// Neither commit should remount content or report an error again.
		commit.click();
		await tick();
		finish.click();
		await tick();
		assert.equal(target.querySelectorAll('output')[0], once);
		assert.equal(target.querySelectorAll('output')[1], persistent);
		assert.deepEqual(logs, []);
	}
});
