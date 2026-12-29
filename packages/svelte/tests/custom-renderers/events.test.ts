// @vitest-environment jsdom
import { assert, test, vi } from 'vitest';
import { on } from 'svelte/events';
import { mount, unmount } from 'svelte';
import { cross } from '../../src/internal/client/custom-renderer/cross.js';
import { create_element, init_operations } from '../../src/internal/client/dom/operations.js';
import {
	current_renderer,
	push_renderer,
	pop_renderer
} from '../../src/internal/client/custom-renderer/state.js';
import { create_test_renderer, dispatch_event, type ObjElement } from './renderer';
import type { Renderer } from '../../src/internal/client/custom-renderer/types.js';

function with_renderer<T>(renderer: Renderer<any> | null, fn: () => T): T {
	const previous = push_renderer(renderer);
	try {
		return fn();
	} finally {
		pop_renderer(previous);
	}
}

test('event listeners belong to the target, not the current renderer', () => {
	const a = create_test_renderer({ cross: false });
	const b = create_test_renderer({ cross: false });

	for (const [owner, other] of [
		[a, b],
		[b, a]
	]) {
		const node = with_renderer(owner, () => create_element('button')) as unknown as ObjElement;
		const add = vi.spyOn(owner, 'addEventListener');
		const remove = vi.spyOn(owner, 'removeEventListener');
		const handler = vi.fn();
		const options = { capture: true, passive: true };
		const stop = with_renderer(other, () => on(node as any, 'pointermove', handler, options));
		const wrapped = node.listeners.pointermove[0].handler;

		assert.deepEqual(add.mock.calls, [[node, 'pointermove', wrapped, options]]);
		assert.equal(add.mock.contexts[0], owner);

		with_renderer(other, () => wrapped.call(node, 'event', 'extra', 42));
		assert.deepEqual(handler.mock.calls, [['event', 'extra', 42]]);
		assert.equal(handler.mock.contexts[0], node);

		with_renderer(other, stop);
		assert.deepEqual(remove.mock.calls, [[node, 'pointermove', wrapped, options]]);
		assert.equal(remove.mock.contexts[0], owner);
		assert.equal(node.listeners.pointermove.length, 0);
		assert.equal(current_renderer, null);
		vi.restoreAllMocks();
	}
});

test('known native targets stay native while a custom renderer is active', async () => {
	const renderer = create_test_renderer({ cross: false });
	const node = document.createElement('button');
	const handler = vi.fn();
	const options = { capture: true };

	// Establish the owner before entering another renderer's context.
	on(node, 'known', handler)();

	for (const type of ['click', 'pointermove', 'touchmove', 'wheel']) {
		const stop = with_renderer(renderer, () => on(node, type, handler, options));
		await Promise.resolve();
		node.dispatchEvent(new Event(type));
		assert.equal(handler.mock.calls.length, 1);
		with_renderer(renderer, stop);
		node.dispatchEvent(new Event(type));
		assert.equal(handler.mock.calls.length, 1);
		handler.mockClear();
	}

	// Removing a deferred DOM listener before it is attached must still cancel it.
	with_renderer(renderer, () => on(node, 'pointermove', handler)());
	await Promise.resolve();
	node.dispatchEvent(new Event('pointermove'));
	assert.equal(handler.mock.calls.length, 0);
});

test('external elements keep the renderer established by their first listener', async () => {
	const renderer = create_test_renderer({ cross: false });
	const node = renderer.createElement('external');
	const handler = vi.fn();
	const stop = with_renderer(renderer, () => on(node as any, 'click', handler));
	dispatch_event(node, 'click');
	await Promise.resolve();
	stop();
	dispatch_event(node, 'click');
	assert.equal(handler.mock.calls.length, 1);

	const stop_async = on(node as any, 'pointermove', handler);
	dispatch_event(node, 'pointermove');
	stop_async();
	dispatch_event(node, 'pointermove');
	assert.equal(handler.mock.calls.length, 2);
});

test('external mount targets and crossing nodes have an owner before the first listener', async () => {
	const a = create_test_renderer({ cross: false });
	const b = create_test_renderer({ cross: false });
	const root = a.createElement('root');
	const host_node = a.createElement('bridge');
	const container = b.createElement('container');
	b.embed = () => ({ node: host_node, container });

	const component = mount(
		(anchor) => {
			cross(b, anchor, () => {});
		},
		{ target: root, renderer: a }
	);

	try {
		await Promise.resolve();
		for (const [node, owner, other] of [
			[root, a, b],
			[host_node, a, b],
			[container, b, a]
		] as const) {
			const handler = vi.fn();
			const add = vi.spyOn(owner, 'addEventListener');
			const stop = with_renderer(other, () => on(node as any, 'pointermove', handler));
			assert.equal(add.mock.calls[0][0], node);
			dispatch_event(node, 'pointermove');
			with_renderer(other, stop);
			dispatch_event(node, 'pointermove');
			assert.equal(handler.mock.calls.length, 1);
			add.mockRestore();
		}
	} finally {
		await unmount(component);
	}
});

test('native mount targets and both sides of DOM crossings are known before the first listener', async () => {
	init_operations();
	const renderer = create_test_renderer({ cross: false });
	const root = document.createElement('main');
	const bridge = document.createElement('div');
	const container = document.createElement('section');
	renderer.embed = () => ({ node: bridge, container: renderer.createFragment() });
	renderer.host = () => ({ container });

	const component = mount(
		(anchor) => {
			cross(renderer, anchor, (guest_anchor) => {
				cross(null, guest_anchor, () => {});
			});
		},
		{ target: root }
	);

	const add = vi.spyOn(renderer, 'addEventListener');
	const remove = vi.spyOn(renderer, 'removeEventListener');
	try {
		await Promise.resolve();
		for (const node of [root, bridge, container]) {
			for (const type of ['click', 'pointermove']) {
				const handler = vi.fn();
				const stop = with_renderer(renderer, () => on(node, type, handler));
				await Promise.resolve();
				node.dispatchEvent(new Event(type));
				assert.equal(handler.mock.calls.length, 1);
				with_renderer(renderer, stop);
				node.dispatchEvent(new Event(type));
				assert.equal(handler.mock.calls.length, 1);
			}
		}
		assert.equal(add.mock.calls.length, 0);
		assert.equal(remove.mock.calls.length, 0);
	} finally {
		add.mockRestore();
		remove.mockRestore();
		await with_renderer(renderer, () => unmount(component));
	}
	assert.equal(root.childNodes.length, 0);
	assert.equal(container.childNodes.length, 0);
});
