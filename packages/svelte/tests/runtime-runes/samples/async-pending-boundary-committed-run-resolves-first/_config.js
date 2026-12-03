import { tick } from 'svelte';
import { test } from '../../test';

const buttons = `
	<button>a</button>
	<button>show</button>
	<button>shift b</button>
	<button>shift p</button>
	<button>pop p</button>
`;

// Like `async-pending-boundary-committed-run-supersedes`, but the run of the batch that committed resolves
// before the earlier batch commits. Its view undoes the earlier batch's write, so its run read a = 0: the
// boundary reveals that committed result right away, and the earlier batch then waits for its own run of `p`
// (a = 1) before committing both `b` and `p` together without tearing
export default test({
	async test({ assert, target }) {
		const [a, show, shift_b, shift_p] = target.querySelectorAll('button');

		shift_b.click();
		await tick();
		assert.htmlEqual(target.innerHTML, `${buttons} <p>b: 0</p>`);

		// batch X: blocked by `b`
		a.click();
		await tick();

		// batch B: creates the pending boundary, its run reads a = 0. B commits, and X runs the expression with a = 1
		show.click();
		await tick();
		assert.htmlEqual(target.innerHTML, `${buttons} <p>b: 0</p> <p>loading p...</p>`);

		// B's run resolves: the boundary reveals B's committed result without waiting for uncommitted X
		shift_p.click();
		await tick();
		assert.htmlEqual(target.innerHTML, `${buttons} <p>b: 0</p> <p>p: 0</p>`);

		// X's `b` resolves, but because the boundary is already revealed, X now waits for its own `p` too
		shift_b.click();
		await tick();
		assert.htmlEqual(target.innerHTML, `${buttons} <p>b: 0</p> <p>p: 0</p>`);

		// X's run resolves and X commits atomically
		shift_p.click();
		await tick();
		assert.htmlEqual(target.innerHTML, `${buttons} <p>b: 1</p> <p>p: 1</p>`);
	}
});
