import { mount, tick, unmount } from 'svelte';
import { assert_ok, test } from '../../assert';

export default test({
	async test({ assert, target, waitUntil, componentCtor }) {
		target.innerHTML =
			'<custom-element><span slot="first"></span><span></span><span slot="other"></span></custom-element>';
		const host = target.firstElementChild;
		assert_ok(host);
		await waitUntil(() => !!host.shadowRoot?.querySelector('slot'));
		assert_ok(host.shadowRoot);

		const other = document.createElement('slot');
		other.name = 'other';
		host.shadowRoot.append(other);

		const [first, unnamed, foreign] = host.children;
		assert.equal(foreign.assignedSlot, other);
		assert.equal(getComputedStyle(first).borderTopWidth, '3px');
		assert.equal(getComputedStyle(first).borderLeftWidth, '5px');
		assert.equal(getComputedStyle(unnamed).borderTopWidth, '3px');
		assert.equal(getComputedStyle(unnamed).borderLeftWidth, '0px');
		assert.equal(getComputedStyle(foreign).borderTopWidth, '0px');

		// Mounted as an ordinary component, the empty slots leave i and b adjacent.
		const component = mount(componentCtor, { target });
		await tick();
		const tail = target.querySelector('b');
		assert_ok(tail);
		assert.equal(getComputedStyle(tail).borderRightWidth, '7px');
		await unmount(component);
	}
});
