import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, raf }) {
		const [hide, trim] = target.querySelectorAll('button');

		assert.throws(() => {
			flushSync(() => hide.click());
		}, /out failed/);

		// The throwing outro counts as finished, but the sibling fade keeps the branch alive.
		assert.htmlEqual(
			target.innerHTML,
			`
				<button>hide</button>
				<button>trim</button>
				<p>if throw</p>
				<p>if fade</p>
				<p>row 1</p>
				<p>row 2</p>
				<p>row 3</p>
			`
		);

		raf.tick(20);
		assert.htmlEqual(
			target.innerHTML,
			`
				<button>hide</button>
				<button>trim</button>
				<p>row 1</p>
				<p>row 2</p>
				<p>row 3</p>
			`
		);

		assert.throws(() => {
			flushSync(() => trim.click());
		}, /out failed/);

		raf.tick(40);
		assert.htmlEqual(
			target.innerHTML,
			`
				<button>hide</button>
				<button>trim</button>
				<p>row 3</p>
			`
		);
	}
});
