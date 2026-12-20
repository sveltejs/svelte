// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bind_resize_observer } from './size.js';

describe('device pixel content box binding', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('explains when the browser does not support device pixel content boxes', () => {
		vi.stubGlobal('ResizeObserverEntry', class {});
		vi.stubGlobal(
			'ResizeObserver',
			class {
				observe() {
					throw new TypeError('Type error');
				}
			}
		);

		expect(() =>
			bind_resize_observer(document.createElement('canvas'), 'devicePixelContentBoxSize', () => {})
		).toThrow(/devicePixelContentBoxSize/);
	});
});
