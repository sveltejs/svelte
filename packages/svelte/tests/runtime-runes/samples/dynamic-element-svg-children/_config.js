import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const svg = target.querySelector('svg');
		const circle = target.querySelector('.nested-literal');
		const rect = target.querySelector('.nested-dynamic');
		const svg_link = target.querySelector('a[href="#svg-link"]');
		const fo = target.querySelector('foreignObject');
		const fo_dynamic = target.querySelector('.fo-dynamic');
		const fo_regular = target.querySelector('.fo-regular');
		const fo_link = target.querySelector('.fo-link');
		const standalone = target.querySelector('.standalone');

		assert.equal(svg?.getAttribute('viewBox'), '0 0 40 40');
		assert.equal(svg?.namespaceURI, 'http://www.w3.org/2000/svg');
		assert.equal(circle?.namespaceURI, 'http://www.w3.org/2000/svg');
		assert.equal(rect?.namespaceURI, 'http://www.w3.org/2000/svg');
		assert.equal(svg_link?.namespaceURI, 'http://www.w3.org/2000/svg');
		assert.equal(fo?.namespaceURI, 'http://www.w3.org/2000/svg');
		assert.equal(fo_dynamic?.namespaceURI, 'http://www.w3.org/1999/xhtml');
		assert.equal(fo_regular?.namespaceURI, 'http://www.w3.org/1999/xhtml');
		assert.equal(fo_link?.namespaceURI, 'http://www.w3.org/1999/xhtml');
		assert.equal(standalone?.namespaceURI, 'http://www.w3.org/2000/svg');

		flushSync(() => {
			target.querySelector('button')?.click();
		});

		const ellipse = target.querySelector('ellipse.nested-dynamic');
		assert.equal(ellipse?.namespaceURI, 'http://www.w3.org/2000/svg');
	}
});
