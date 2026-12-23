import { flushSync, mount, unmount } from 'svelte';
import { vi } from 'vitest';
import { test } from '../../test-dom.test';
import renderer, { container } from './_renderer';

export default test({
	target: 'dom',
	async test({ assert, dispatch_event, mod }) {
		vi.stubGlobal(
			'ResizeObserver',
			class {
				observe() {}
				unobserve() {}
			}
		);

		// jsdom has no layout, so make the width depend on the position, as `:first-child` styles would
		Object.defineProperty(HTMLDivElement.prototype, 'clientWidth', {
			configurable: true,
			get() {
				return this === this.parentNode.firstElementChild ? 200 : 100;
			}
		});

		document.body.appendChild(container);

		/** @type {Array<[string, number]>} */
		const sizes = [];
		/**
		 * @param {string} item
		 * @param {number} width
		 */
		const log = (item, width) => sizes.push([item, width]);

		const root = renderer.createFragment();
		const list = mount(mod.List, { renderer, target: root, props: { log } });

		try {
			flushSync();

			const prepend = root.children.find(
				(node) => node.type === 'element' && node.name === 'button'
			);
			flushSync(() => dispatch_event(prepend, 'click'));

			// `a` is appended to the shared container before being moved to the front of it,
			// and must be measured after it has moved
			assert.deepEqual(sizes, [
				['b', 200],
				['a', 200]
			]);
		} finally {
			await unmount(list);
			container.remove();
			delete (/** @type {any} */ (HTMLDivElement.prototype).clientWidth);
			vi.unstubAllGlobals();
		}
	}
});
