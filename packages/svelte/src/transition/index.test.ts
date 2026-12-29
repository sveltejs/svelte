import { afterEach, assert, test, vi } from 'vitest';
import { blur, draw, fly } from './index.js';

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

test('fly accepts string values with a leading + sign', () => {
	vi.stubGlobal('getComputedStyle', () => ({ opacity: '1', transform: 'none' }));

	const node = {} as unknown as Element;
	const { css } = fly(node, { x: '+20px', y: '+.5rem' });

	assert.match(css!(0, 1), /translate\(20px, 0\.5rem\)/);
	assert.notMatch(css!(0, 1), /NaN/);
});

test('blur accepts an amount with a leading + sign', () => {
	vi.stubGlobal('getComputedStyle', () => ({ opacity: '1', filter: 'none' }));

	const node = {} as unknown as Element;
	const { css } = blur(node, { amount: '+5px' });

	assert.match(css!(0, 1), /blur\(5px\)/);
	assert.notMatch(css!(0, 1), /NaN/);
});
