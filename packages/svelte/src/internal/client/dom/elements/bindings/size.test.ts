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
