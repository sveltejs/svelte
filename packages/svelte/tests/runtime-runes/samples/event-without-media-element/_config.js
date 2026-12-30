import { test } from '../../test';

const media_element = Object.getOwnPropertyDescriptor(globalThis, 'HTMLMediaElement');

export default test({
	before_test() {
		Reflect.deleteProperty(globalThis, 'HTMLMediaElement');
	},

	after_test() {
		if (media_element) {
			Object.defineProperty(globalThis, 'HTMLMediaElement', media_element);
		}
	},

	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		button.click();
		assert.deepEqual(logs, ['clicked']);
	}
});
