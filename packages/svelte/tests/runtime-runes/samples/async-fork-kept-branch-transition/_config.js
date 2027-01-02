import { tick } from 'svelte';
import { test } from '../../test';

// An outroed branch stays reactive for the fork, but only intros on commit.
export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [fork1, hide, fork2, discard2, commit1] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '<div>hi</div>');
		logs.length = 0;

		fork1.click();
		await tick();

		hide.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '');
		assert.deepEqual(logs.splice(0), ['tick:0']);

		// Another fork adopts it without committing.
		fork2.click();
		await tick();
		assert.deepEqual(logs, []);

		discard2.click();
		await tick();
		assert.deepEqual(logs, []);

		commit1.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<div>hi</div>');
		assert.deepEqual(logs, ['introstart', 'tick:1']);
	}
});
