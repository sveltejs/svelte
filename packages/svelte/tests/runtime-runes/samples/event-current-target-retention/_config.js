import { test } from '../../test';

export default test({
	test({ assert, target, window, logs }) {
		const [button] = target.querySelectorAll('button');
		button.click();

		const [correct_during_dispatch, get_current_target] = logs;

		// still proxied to the element while the handler runs
		assert.equal(correct_during_dispatch, true);

		// but the getter outlives the dispatch, so it falls back to the document instead
		// of keeping the last target of the path reachable
		assert.equal(get_current_target() === window.document, true);
	}
});
