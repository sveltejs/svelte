import { flushSync } from '../../../../src/index-client';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [sort_btn, sort_url_btn] = target.querySelectorAll('button');

		assert.htmlEqual(
			target.innerHTML,
			`<div>b=2&amp;a=1 | runs: 1</div><div>https://example.com/?a=hello%20world&amp;b=1 | url_runs: 1</div><button>sort</button><button>sort url</button>`
		);

		// First sort changes order, so readers are notified
		flushSync(() => {
			sort_btn?.click();
		});
		assert.htmlEqual(
			target.innerHTML,
			`<div>a=1&amp;b=2 | runs: 2</div><div>https://example.com/?a=hello%20world&amp;b=1 | url_runs: 1</div><button>sort</button><button>sort url</button>`
		);

		// Subsequent sort on already-sorted params must not notify readers
		flushSync(() => {
			sort_btn?.click();
		});
		assert.htmlEqual(
			target.innerHTML,
			`<div>a=1&amp;b=2 | runs: 2</div><div>https://example.com/?a=hello%20world&amp;b=1 | url_runs: 1</div><button>sort</button><button>sort url</button>`
		);

		// Sorting already-ordered params on a SvelteURL still normalizes its query string without notifying searchParams readers
		flushSync(() => {
			sort_url_btn?.click();
		});
		assert.htmlEqual(
			target.innerHTML,
			`<div>a=1&amp;b=2 | runs: 2</div><div>https://example.com/?a=hello+world&amp;b=1 | url_runs: 1</div><button>sort</button><button>sort url</button>`
		);
	}
});
