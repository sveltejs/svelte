import { test } from '../../test';

let writes = [];
let saved;

export default test({
	// A controlled {@html} writes innerHTML before insertion on the client.
	mode: ['client'],

	before_test() {
		writes = [];
		saved = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
		Object.defineProperty(Element.prototype, 'innerHTML', {
			configurable: true,
			enumerable: saved?.enumerable === true,
			get: saved?.get,
			set(value) {
				writes.push({ tag: this.tagName, main: this.ownerDocument === document });
				saved?.set?.call(this, value);
			}
		});
	},
	after_test() {
		if (saved) Object.defineProperty(Element.prototype, 'innerHTML', saved);
	},
	test({ assert }) {
		assert.ok(writes.some((w) => w.tag === 'DIV'));
		assert.deepEqual(
			writes.filter((w) => !w.main),
			[]
		);
	}
});
