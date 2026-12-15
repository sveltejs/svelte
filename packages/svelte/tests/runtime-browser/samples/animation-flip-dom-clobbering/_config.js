import { test } from '../../assert';

export default test({
	test({ assert, target, component }) {
		const { flip } = component;
		const get_computed_style = window.getComputedStyle;
		let reads = 0;

		// Fail rather than freezing the browser if an ancestor is visited indefinitely.
		window.getComputedStyle = (element) => {
			if (++reads > 100) throw new Error('FLIP ancestor traversal did not terminate');
			return get_computed_style(element);
		};

		/** @param {Element} node */
		function check(node, x = 100) {
			const zoom_descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'currentCSSZoom');
			try {
				for (const fallback of [false, true]) {
					if (fallback) Reflect.deleteProperty(Element.prototype, 'currentCSSZoom');
					reads = 0;
					const animation = flip(node, {
						from: new DOMRect(100, 0, 10, 10),
						to: new DOMRect(0, 0, 10, 10)
					});
					assert.equal(animation.css?.(0, 1), `translate: ${x}px 0px;`);
				}
			} finally {
				if (zoom_descriptor) {
					Object.defineProperty(Element.prototype, 'currentCSSZoom', zoom_descriptor);
				}
			}
		}

		try {
			target.innerHTML = '<form name="host"><div></div></form>';
			const [form] = target.querySelectorAll('form');
			const [div] = form.querySelectorAll('div');
			assert.equal(/** @type {any} */ (document).host, form);
			form.style.scale = '2';
			check(div, 50);

			// Form controls must not replace the form's native traversal properties.
			for (const name of [
				'assignedSlot',
				'parentElement',
				'parentNode',
				'getRootNode',
				'nodeType'
			]) {
				form.innerHTML = `<input name="${name}">`;
				const [input] = form.querySelectorAll('input');
				assert.equal(/** @type {any} */ (form)[name], input);
				check(input, 50);
			}

			// A detached tree ends at an ordinary DocumentFragment.
			const fragment = document.createDocumentFragment();
			fragment.append(div);
			check(div);

			// Native accessors must still follow both shadow hosts and assigned slots.
			const host = document.createElement('div');
			host.style.scale = '2';
			target.replaceChildren(host);
			const root = host.attachShadow({ mode: 'open' });
			root.innerHTML = '<div><slot style="scale: 2"></slot></div>';
			const [shadow_div] = root.querySelectorAll('div');
			check(shadow_div, 50);
			host.append(div);
			check(div, 25);

			// Shadow roots from another window have a different prototype chain.
			const iframe = document.createElement('iframe');
			target.append(iframe);
			const other_document = /** @type {Document} */ (iframe.contentDocument);
			const other_host = other_document.createElement('div');
			other_host.style.scale = '2';
			other_document.body.append(other_host);
			const other_root = other_host.attachShadow({ mode: 'open' });
			other_root.innerHTML = '<div></div>';
			const [other_div] = other_root.querySelectorAll('div');
			check(other_div, 50);
		} finally {
			window.getComputedStyle = get_computed_style;
		}
	}
});
