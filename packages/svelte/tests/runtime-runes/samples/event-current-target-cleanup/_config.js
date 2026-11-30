import { test } from '../../test';

export default test({
	test({ assert, target, window, logs }) {
		for (const button of target.querySelectorAll('button')) {
			logs.length = 0;
			button.click();
			assert.equal(logs.length, 2);
			assert.equal(logs[0], true);

			// V8 can retain the descriptor even after event.currentTarget is deleted.
			// Retain the getter explicitly so this does not depend on garbage collection.
			const get_current_target = logs[1];
			assert.equal(get_current_target() === window.document, true);
		}
	}
});
