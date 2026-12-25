import { flushSync } from 'svelte';
import { ok, test } from '../../test';

export default test({
	test({ assert, target }) {
		const svg = target.querySelector('#dynamic-svg');
		const title = svg?.querySelector('title');
		const gradient = svg?.querySelector('linearGradient');
		const circle = svg?.querySelector('circle');

		ok(svg);
		ok(title);
		ok(gradient);
		ok(circle);

		assert.equal(svg.namespaceURI, 'http://www.w3.org/2000/svg');
		assert.equal(svg.getAttribute('viewBox'), '0 0 100 100');
		assert.equal(title.namespaceURI, 'http://www.w3.org/2000/svg');
		assert.equal(gradient.namespaceURI, 'http://www.w3.org/2000/svg');
		assert.equal(gradient.tagName, 'linearGradient');
		assert.equal(circle.namespaceURI, 'http://www.w3.org/2000/svg');

		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());

		const rect = svg.querySelector('rect');
		ok(rect);
		assert.equal(rect.namespaceURI, 'http://www.w3.org/2000/svg');

		const math = target.querySelector('#dynamic-math');
		const mrow = math?.querySelector('mrow');
		const mi = math?.querySelector('mi');
		ok(math);
		ok(mrow);
		ok(mi);
		assert.equal(math.namespaceURI, 'http://www.w3.org/1998/Math/MathML');
		assert.equal(mrow.namespaceURI, 'http://www.w3.org/1998/Math/MathML');
		assert.equal(mi.namespaceURI, 'http://www.w3.org/1998/Math/MathML');

		const wrapper = target.querySelector('#html-with-svgs');
		ok(wrapper);
		assert.equal(wrapper.namespaceURI, 'http://www.w3.org/1999/xhtml');
		assert.equal(
			wrapper.innerHTML.replace(/<!--.*?-->/g, ''),
			'<svg><circle cx="5" cy="5" r="5"></circle></svg> <svg><rect width="10" height="10"></rect></svg>'
		);
		for (const inline_svg of wrapper.querySelectorAll('svg')) {
			assert.equal(inline_svg.namespaceURI, 'http://www.w3.org/2000/svg');
		}

		const dynamic_wrapper = target.querySelector('#html-with-dynamic-svgs');
		ok(dynamic_wrapper);
		assert.equal(dynamic_wrapper.namespaceURI, 'http://www.w3.org/1999/xhtml');
		assert.equal(
			dynamic_wrapper.innerHTML.replace(/<!--.*?-->/g, ''),
			'<svg xmlns="http://www.w3.org/2000/svg"><circle cx="5" cy="5" r="5"></circle></svg> <svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"></rect></svg>'
		);
		for (const inline_svg of dynamic_wrapper.querySelectorAll('svg')) {
			assert.equal(inline_svg.namespaceURI, 'http://www.w3.org/2000/svg');
		}
	}
});
