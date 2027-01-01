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
		document.body.innerHTML = '';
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

	function create_element() {
		return document.body.appendChild(document.createElement('div'));
	}

	it('reads all initial element sizes before invoking any setter or user effect', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root, effect } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');

		const events: string[] = [];
		const el_a = create_element();
		const el_b = create_element();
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
		const el_a = create_element();
		const el_b = create_element();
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

	it('only reads a detached element when its own binding runs', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');

		const events: string[] = [];
		const el_a = create_element();
		const el_b = document.createElement('div');
		define_tracked_size(el_a, 'clientWidth', 100, events, 'a');
		define_tracked_size(el_b, 'clientWidth', 0, events, 'b');

		let destroy: (() => void) | undefined;
		flushSync(() => {
			destroy = effect_root(() => {
				bind_element_size(el_a, 'clientWidth', (v) => events.push(`write:a=${v}`));
				bind_element_size(el_b, 'clientWidth', (v) => events.push(`write:b=${v}`));
			});
		});

		expect(events).toEqual(['read:a', 'write:a=100', 'read:b', 'write:b=0']);
		destroy?.();
	});

	it('does not use a size that was read during an earlier flush', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root, effect } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');

		const events: string[] = [];
		const el_a = create_element();
		const el_b = create_element();
		let width_b = 200;
		define_tracked_size(el_a, 'clientWidth', 100, events, 'a');
		Object.defineProperty(el_b, 'clientWidth', {
			get() {
				events.push('read:b');
				return width_b;
			}
		});

		let destroy: (() => void) | undefined;
		flushSync(() => {
			destroy = effect_root(() => {
				// like a binding next to `use:`, which is only set up once effects run
				effect(() => {
					bind_element_size(el_b, 'clientWidth', (v) => events.push(`write:b=${v}`));
				});
				bind_element_size(el_a, 'clientWidth', (v) => {
					events.push(`write:a=${v}`);
					width_b = 300;
				});
			});
		});

		expect(events).toEqual(['read:a', 'read:b', 'write:a=100', 'read:b', 'write:b=300']);
		destroy?.();
	});

	it('batches offsetHeight reads and flushes reactive state written by setters', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root, effect } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');
		const { source, set } = await import('../../../reactivity/sources.js');
		const { get } = await import('../../../runtime.js');

		const events: string[] = [];
		const el_a = create_element();
		const el_b = create_element();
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

	it('reports the size when bind_element_size is the only reactive work', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root } = await import('../../../reactivity/effects.js');
		const { tick } = await import('../../../runtime.js');

		const events: string[] = [];
		const el = create_element();
		define_tracked_size(el, 'clientWidth', 150, events, 'a');

		const destroy = effect_root(() => {
			bind_element_size(el, 'clientWidth', (v) => events.push(`write:a=${v}`));
		});

		await tick();

		expect(events).toEqual(['read:a', 'write:a=150']);
		destroy();
	});

	it('reports the size of bindings set up inside a user effect', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { effect_root, effect } = await import('../../../reactivity/effects.js');
		const { tick } = await import('../../../runtime.js');

		const events: string[] = [];
		const el = create_element();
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

	it('measures again inside an element whose attachment ran after the sizes were read', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { attach } = await import('../attachments.js');
		const { effect_root } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');

		const events: string[] = [];
		const el_a = create_element();
		const wrapper = create_element();
		const el_b = wrapper.appendChild(document.createElement('div'));
		const el_c = create_element();
		let width_b = 120;
		define_tracked_size(el_a, 'clientWidth', 100, events, 'a');
		Object.defineProperty(el_b, 'clientWidth', {
			get() {
				events.push('read:b');
				return width_b;
			}
		});
		define_tracked_size(el_c, 'clientWidth', 200, events, 'c');

		let destroy: (() => void) | undefined;
		flushSync(() => {
			destroy = effect_root(() => {
				bind_element_size(el_a, 'clientWidth', (v) => events.push(`write:a=${v}`));
				attach(wrapper, () => () => {
					events.push('attach');
					width_b = 300;
				});
				bind_element_size(el_b, 'clientWidth', (v) => events.push(`write:b=${v}`));
				bind_element_size(el_c, 'clientWidth', (v) => events.push(`write:c=${v}`));
			});
		});

		expect(events).toEqual([
			'read:a',
			'read:b',
			'read:c',
			'write:a=100',
			'attach',
			'read:b',
			'write:b=300',
			'write:c=200'
		]);
		destroy?.();
	});

	it('reads once inside an element whose attachment ran before the sizes were read', async () => {
		stub_resize_observer();
		const { bind_element_size } = await import('./size.js');
		const { attach } = await import('../attachments.js');
		const { effect_root } = await import('../../../reactivity/effects.js');
		const { flushSync } = await import('../../../reactivity/batch.js');

		const events: string[] = [];
		const wrapper = create_element();
		const el_a = wrapper.appendChild(document.createElement('div'));
		const el_b = wrapper.appendChild(document.createElement('div'));
		define_tracked_size(el_a, 'clientWidth', 100, events, 'a');
		define_tracked_size(el_b, 'clientWidth', 200, events, 'b');

		let destroy: (() => void) | undefined;
		flushSync(() => {
			destroy = effect_root(() => {
				attach(wrapper, () => () => {
					events.push('attach');
				});
				bind_element_size(el_a, 'clientWidth', (v) => events.push(`write:a=${v}`));
				bind_element_size(el_b, 'clientWidth', (v) => events.push(`write:b=${v}`));
			});
		});

		expect(events).toEqual(['attach', 'read:a', 'read:b', 'write:a=100', 'write:b=200']);
		destroy?.();
	});
});
