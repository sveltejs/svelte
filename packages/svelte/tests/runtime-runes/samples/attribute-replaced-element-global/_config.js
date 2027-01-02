import { flushSync } from 'svelte';
import { test } from '../../test';

const Element = globalThis.Element;

export default test({
	before_test() {
		// The prototype chain of an element doesn't contain `Element.prototype` when a script replaced
		// `window.Element`, or when the element comes from another realm (e.g. an iframe's document)
		globalThis.Element = /** @type {any} */ (function Element() {});
	},

	after_test() {
		globalThis.Element = Element;
	},

	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [div] = target.querySelectorAll('div');

		assert.equal(button.getAttribute('aria-expanded'), 'false');

		// once `Element` is back, the `hidden` setter is used again, so the fallback wasn't cached
		globalThis.Element = Element;

		flushSync(() => button.click());

		assert.equal(button.getAttribute('aria-expanded'), 'true');
		assert.equal(div.hidden, false);
	}
});
