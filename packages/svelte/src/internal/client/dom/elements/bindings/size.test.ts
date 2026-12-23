// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('device pixel content box binding', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.resetModules();
	});

	it('explains when observing the device pixel box fails', async () => {
		vi.stubGlobal(
			'ResizeObserver',
			class {
				observe() {
					throw new TypeError('Type error');
				}
			}
		);
		const { bind_resize_observer } = await import('./size.js');
		expect(() =>
			bind_resize_observer(document.createElement('canvas'), 'devicePixelContentBoxSize', () => {})
		).toThrow(/devicePixelContentBoxSize/);
	});

	it('accepts entries with device pixel sizes on the instance', async () => {
		let deliver: (entries: unknown[]) => void = () => {};
		const observe = vi.fn();
		const unobserve = vi.fn();
		vi.stubGlobal('ResizeObserverEntry', class {});
		vi.stubGlobal(
			'ResizeObserver',
			class {
				constructor(callback: typeof deliver) {
					deliver = callback;
				}
				observe = observe;
				unobserve = unobserve;
			}
		);
		const { bind_resize_observer } = await import('./size.js');
		const { effect_root } = await import('../../../reactivity/effects.js');
		const canvas = document.createElement('canvas');
		const set = vi.fn();
		const destroy = effect_root(() =>
			bind_resize_observer(canvas, 'devicePixelContentBoxSize', set)
		);
		const size = [{ inlineSize: 246, blockSize: 100 }];
		deliver([{ target: canvas, devicePixelContentBoxSize: size }]);
		expect(observe).toHaveBeenCalledWith(canvas, { box: 'device-pixel-content-box' });
		expect(set).toHaveBeenCalledWith(size);
		destroy();
		expect(unobserve).toHaveBeenCalledWith(canvas);
	});
});

describe('element size binding batching', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.resetModules();
	});

	function stub_resize_observer() {
		const observe = vi.fn();
		const unobserve = vi.fn();
		vi.stubGlobal(
			'ResizeObserver',
			class {
				observe = observe;
				unobserve = unobserve;
			}
		);
		return { observe, unobserve };
	}

	function define_tracked_size(
		el: HTMLElement,
		prop: 'clientWidth' | 'clientHeight' | 'offsetWidth' | 'offsetHeight',
		value: number,
		events: string[],
		label: string
	) {
		Object.defineProperty(el, prop, {
			configurable: true,
			get() {
				events.push(`read:${label}`);
				return value;
			}
		});
	}

	it('reads all initial element sizes before invoking any setter or user effect', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root, effect } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');

		const events: string[] = [];
		const el_a = document.createElement('div');
		const el_b = document.createElement('div');
		define_tracked_size(el_a, 'clientWidth', 120, events, 'a');
		define_tracked_size(el_b, 'clientWidth', 240, events, 'b');

		let destroy: (() => void) | undefined;
		flushSync(() => {
			destroy = effect_root(() => {
				bind_element_size(el_a, 'clientWidth', (v) => events.push(`write:a=${v}`));
				bind_element_size(el_b, 'clientWidth', (v) => events.push(`write:b=${v}`));
				effect(() => {
					events.push('effect');
				});
			});
		});

		expect(events).toEqual(['read:a', 'read:b', 'write:a=120', 'write:b=240', 'effect']);
		destroy?.();
	});

	it('skips queued reads torn down before the batch commits', async () => {
		const { unobserve } = stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');

		const events: string[] = [];
		const el_a = document.createElement('div');
		const el_b = document.createElement('div');
		define_tracked_size(el_a, 'clientWidth', 100, events, 'a');
		define_tracked_size(el_b, 'clientWidth', 200, events, 'b');

		let destroy_a: (() => void) | undefined;
		let destroy_b: (() => void) | undefined;
		flushSync(() => {
			destroy_a = effect_root(() => {
				bind_element_size(el_a, 'clientWidth', (v) => events.push(`write:a=${v}`));
			});
			destroy_b = effect_root(() => {
				bind_element_size(el_b, 'clientWidth', (v) => events.push(`write:b=${v}`));
			});
			destroy_a();
		});

		expect(events).toEqual(['read:b', 'write:b=200']);
		expect(unobserve).toHaveBeenCalledWith(el_a);
		destroy_b?.();
		expect(unobserve).toHaveBeenCalledWith(el_b);
	});

	it('batches offsetHeight reads and flushes reactive state written by setters', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root, effect } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');
		const { source, set } = await import('../../../reactivity/sources.js');
		const { get } = await import('../../../runtime.js');

		const events: string[] = [];
		const el_a = document.createElement('div');
		const el_b = document.createElement('div');
		define_tracked_size(el_a, 'offsetHeight', 40, events, 'a');
		define_tracked_size(el_b, 'offsetHeight', 80, events, 'b');

		const height_a = source(0);
		const height_b = source(0);
		let destroy: (() => void) | undefined;
		flushSync(() => {
			destroy = effect_root(() => {
				bind_element_size(el_a, 'offsetHeight', (v) => {
					events.push(`write:a=${v}`);
					set(height_a, v);
				});
				bind_element_size(el_b, 'offsetHeight', (v) => {
					events.push(`write:b=${v}`);
					set(height_b, v);
				});
				effect(() => {
					events.push(`effect:${get(height_a)},${get(height_b)}`);
				});
			});
		});

		expect(events).toEqual(['read:a', 'read:b', 'write:a=40', 'write:b=80', 'effect:40,80']);
		destroy?.();
	});

	it('defers inert size bindings until they become active again', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');
		const { INERT } = await import('../../../constants.js');
		const { source, set } = await import('../../../reactivity/sources.js');
		const runtime = await import('../../../runtime.js');

		const events: string[] = [];
		const el = document.createElement('div');
		define_tracked_size(el, 'clientWidth', 160, events, 'a');

		const tick = source(0);
		let captured: NonNullable<typeof runtime.active_effect> | null = null;
		let destroy: (() => void) | undefined;
		flushSync(() => {
			destroy = effect_root(() => {
				// White-box toggle to simulate a paused branch marked INERT during mount.
				captured = runtime.active_effect;
				bind_element_size(el, 'clientWidth', (v) => events.push(`write:a=${v}`));
				if (captured !== null) captured.f |= INERT;
			});
		});

		expect(captured).not.toBeNull();
		expect(events).toEqual([]);

		flushSync(() => {
			if (captured !== null) captured.f &= ~INERT;
			// Trigger a new batch flush after INERT is cleared.
			set(tick, 1);
		});

		expect(events).toEqual(['read:a', 'write:a=160']);
		destroy?.();
	});

	it('schedules a flush when bind_element_size is the only reactive work', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root } = await import('../../../reactivity/effects.js');
		const { tick } = await import('../../../runtime.js');

		const events: string[] = [];
		const el = document.createElement('div');
		define_tracked_size(el, 'clientWidth', 150, events, 'a');

		const destroy = effect_root(() => {
			bind_element_size(el, 'clientWidth', (v) => events.push(`write:a=${v}`));
		});

		await tick();

		expect(events).toEqual(['read:a', 'write:a=150']);
		destroy();
	});

	it('continues flushing remaining size bindings when a setter throws', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');

		const events: string[] = [];
		const el_a = document.createElement('div');
		const el_b = document.createElement('div');
		define_tracked_size(el_a, 'clientWidth', 110, events, 'a');
		define_tracked_size(el_b, 'clientWidth', 220, events, 'b');

		let destroy: (() => void) | undefined;
		expect(() => {
			flushSync(() => {
				destroy = effect_root(() => {
					bind_element_size(el_a, 'clientWidth', () => {
						events.push('write:a:throw');
						throw new Error('setter failed');
					});
					bind_element_size(el_b, 'clientWidth', (v) => events.push(`write:b=${v}`));
				});
			});
		}).toThrow('setter failed');

		expect(events).toEqual(['read:a', 'read:b', 'write:a:throw', 'write:b=220']);
		destroy?.();
	});

	it('flushes size bindings registered inside a user effect without another trigger', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root, effect } = await import('../../../reactivity/effects.js');
		const { tick } = await import('../../../runtime.js');

		const events: string[] = [];
		const el = document.createElement('div');
		define_tracked_size(el, 'clientWidth', 180, events, 'a');

		const destroy = effect_root(() => {
			effect(() => {
				bind_element_size(el, 'clientWidth', (v) => events.push(`write:a=${v}`));
			});
		});

		await tick();

		expect(events).toEqual(['read:a', 'write:a=180']);
		destroy();
	});
});
