import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, instance }) {
		const [output] = target.querySelectorAll('output');
		const toggle = /** @type {HTMLButtonElement} */ (target.querySelector('#toggle'));
		const inc = /** @type {HTMLButtonElement} */ (target.querySelector('#inc'));

		instance.resolve_gate();
		await tick();

		// Write state read by the binding while the {#await} branch is still offscreen
		flushSync(() => toggle.click());

		instance.resolve_second('second');
		await tick();

		assert.htmlEqual(
			output.innerHTML,
			'<details open=""><summary>group</summary></details><p>second / false / 0</p>'
		);

		// Subsequent updates inside the branch must keep working
		flushSync(() => inc.click());

		assert.htmlEqual(
			output.innerHTML,
			'<details open=""><summary>group</summary></details><p>second / false / 1</p>'
		);
	}
});
