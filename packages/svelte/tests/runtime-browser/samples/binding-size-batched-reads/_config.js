import { test } from '../../assert';
import { log } from './log.js';

export default test({
	before_test() {
		const descriptor = /** @type {PropertyDescriptor} */ (
			Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')
		);

		Object.defineProperty(HTMLDivElement.prototype, 'clientWidth', {
			configurable: true,
			get() {
				log.push('read');
				return descriptor.get?.call(this);
			}
		});
	},
	// each item's effect writes a style after its size is reported, which must not
	// force layout to be recalculated before the next item is measured
	async test({ assert }) {
		assert.deepEqual(log, ['read', 'read', 'read', 'write', 'write', 'write']);
	}
});
