import { flushSync } from 'svelte';
import { assert_mirror, serialize } from '../../platform';
import renderer, { connections } from '../../renderer';
import { test } from '../../suite';

export default test({
	// every crossing renders into the same platform root, so they must share a tree root
	target: 'dom',
	test({ assert, instance, target }) {
		const container = /** @type {any} */ (target.querySelector('section')).platform;
		const root = renderer.createRoot(container);

		assert.equal(serialize(container), '<label>a</label><label>b</label><label>c</label>');
		assert.equal(connections.open, 3);
		assert_mirror(root);

		// keyed reorders move the host nodes, and the content in the shared container follows
		instance.reverse();
		flushSync();
		assert.equal(serialize(container), '<label>c</label><label>b</label><label>a</label>');
		assert_mirror(root);

		instance.remove_first();
		flushSync();
		assert.equal(serialize(container), '<label>b</label><label>a</label>');
		assert.equal(connections.open, 2);
		assert_mirror(root);
	}
});
