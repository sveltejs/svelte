import { flushSync } from '../../../../src/index-client';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const button = target.querySelector('button');

		assert.htmlEqual(target.innerHTML, `<div>b=2&amp;a=1 | runs: 1</div><button>sort</button>`);

		// First sort changes order, so readers are notified
		flushSync(() => {
			button?.click();
		});
		assert.htmlEqual(target.innerHTML, `<div>a=1&amp;b=2 | runs: 2</div><button>sort</button>`);

		// Subsequent sort on already-sorted params must not notify readers
		flushSync(() => {
			button?.click();
		});
		assert.htmlEqual(target.innerHTML, `<div>a=1&amp;b=2 | runs: 2</div><button>sort</button>`);
	}
});
