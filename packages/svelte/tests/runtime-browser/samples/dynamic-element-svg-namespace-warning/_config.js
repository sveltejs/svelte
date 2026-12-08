import { flushSync } from 'svelte';
import { test } from '../../assert';

/** @type {string[]} */
const warnings = [];
/** @type {Element | null} */
let claimed;
let constructions = 0;
const warn = console.warn;

/** @param {string} tag */
function warning(tag) {
	return `%c[svelte] svelte_element_invalid_namespace\n%c\`<svelte:element this={'${tag}'}>\` will be created without the SVG namespace. Add an \`xmlns="http://www.w3.org/2000/svg"\` attribute to this element or an ancestor \`<svelte:element>\`\nhttps://svelte.dev/e/svelte_element_invalid_namespace`;
}

export default test({
	compileOptions: { dev: true },

	before_test() {
		claimed = document.querySelector('#missing-namespace circle');
		customElements.define(
			'namespace-probe',
			class extends HTMLElement {
				constructor() {
					super();
					constructions++;
				}
			}
		);
		console.warn = (message) => warnings.push(message);
	},

	test({ assert, target }) {
		try {
			const [svg] = target.querySelectorAll('#missing-namespace');
			const [button] = target.querySelectorAll('button');
			const [circle] = svg.querySelectorAll('circle');

			assert.equal(
				circle.namespaceURI,
				claimed ? 'http://www.w3.org/2000/svg' : 'http://www.w3.org/1999/xhtml'
			);
			if (claimed) assert.equal(circle === claimed, true);
			assert.deepEqual(warnings.splice(0), [warning('circle')]);
			assert.equal(constructions, 1);

			flushSync(() => button.click());
			assert.deepEqual(warnings.splice(0), [warning('rect')]);
			assert.equal(svg.querySelector('rect')?.namespaceURI, 'http://www.w3.org/1999/xhtml');

			flushSync(() => button.click());
			assert.deepEqual(warnings.splice(0), []);
			assert.equal(svg.children.length, 0);

			flushSync(() => button.click());
			assert.deepEqual(warnings.splice(0), [warning('g')]);
		} finally {
			console.warn = warn;
		}
	}
});
