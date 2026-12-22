import { test } from '../../test';

export default test({
	test({ assert, target, window, logs }) {
		const [button] = target.querySelectorAll('button');
		button.click();

		const [element, fn] = logs;

		// still proxied to the element while the handler runs
		assert.equal(element, button);

		// but the getter outlives the dispatch, so it falls back to the document instead
		// of keeping the last target of the path reachable
		assert.equal(fn(), window.document);
	}
});
