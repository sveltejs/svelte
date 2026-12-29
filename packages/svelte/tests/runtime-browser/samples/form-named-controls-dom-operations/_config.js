import { flushSync } from 'svelte';
import { test } from '../../assert';

// controls are exposed as properties of their form, shadowing DOM methods with the same name
export default test({
	async test({ assert, target }) {
		const [toggle, reverse, set_text, unmount] = target.querySelectorAll('button');
		const [conditional, list, after] = target.querySelectorAll('div');
		const mount_target = /** @type {HTMLFormElement} */ (target.lastElementChild);

		flushSync(() => toggle.click());
		assert.equal(conditional.querySelector('form'), null);

		flushSync(() => reverse.click());
		assert.deepEqual(
			Array.from(list.querySelectorAll('form'), (form) => form.dataset.item),
			['c', 'b', 'a']
		);

		flushSync(() => set_text.click());
		assert.equal(after.textContent, 'text');

		assert.equal(mount_target.textContent, 'child');
		flushSync(() => unmount.click());
		assert.equal(mount_target.childNodes.length, 2);
	}
});
