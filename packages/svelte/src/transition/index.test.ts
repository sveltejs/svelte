import { afterEach, assert, test, vi } from 'vitest';
import { draw } from './index.js';

function path(length: number) {
	return { getTotalLength: () => length } as unknown as SVGPathElement;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

test('draw adds a fractional stroke width to the length of a path with round caps', () => {
	vi.stubGlobal('getComputedStyle', () => ({ strokeLinecap: 'round', strokeWidth: '0.5px' }));

	const { css } = draw(path(100));
	assert.match(css!(0, 1), /stroke-dasharray: 100\.5;/);
});

test('draw does not add the stroke width for butt caps', () => {
	vi.stubGlobal('getComputedStyle', () => ({ strokeLinecap: 'butt', strokeWidth: '2.5px' }));

	const { css } = draw(path(100));
	assert.match(css!(0, 1), /stroke-dasharray: 100;/);
});
