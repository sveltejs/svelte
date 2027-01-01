import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf, logs }) {
		const [
			load1,
			close1,
			resolve1,
			load2,
			close2,
			resolve2,
			reopen2,
			resolve2b,
			load3,
			close3,
			resolve3,
			empty4,
			close4,
			resolve4,
			load5,
			close5,
			resolve5,
			reopen5,
			resolve5b,
			load6,
			close6,
			resolve6,
			empty7,
			close7,
			restore7,
			resolve7
		] = target.querySelectorAll('button');

		// 1. Exact sveltebot-app R2 repro: Load -> Close -> Resolve before fade ends
		load1.click();
		await tick();
		assert.deepEqual(logs, ['load1 abc']);

		close1.click();
		await tick();
		raf.tick(100);

		resolve1.click();
		await tick();
		raf.tick(5200);

		assert.deepEqual(logs, ['load1 abc']);
		assert.htmlEqual(target.querySelector('p.count1')?.innerHTML ?? '', '1');
		assert.htmlEqual(target.querySelector('output.out1')?.innerHTML ?? '', '<b>done</b>');

		logs.length = 0;

		// 2. Partial filter drop: 'abc' reused without re-fetch, 'xyz' cleaned up
		load2.click();
		await tick();
		assert.deepEqual(logs, ['load2 abc', 'load2 xyz']);

		close2.click();
		await tick();
		raf.tick(5300);

		resolve2.click();
		await tick();
		raf.tick(10400);

		assert.deepEqual(logs, ['load2 abc', 'load2 xyz', 'attach2 abc']);
		assert.htmlEqual(target.querySelector('p.count2')?.innerHTML ?? '', '2');
		assert.htmlEqual(target.querySelector('output.out2')?.innerHTML ?? '', '<b>done:abc</b>');

		// Reopening recreates 'xyz' fresh (proving it was destroyed, not leaked offscreen)
		logs.length = 0;
		reopen2.click();
		await tick();
		assert.deepEqual(logs, ['load2 xyz']);

		resolve2b.click();
		await tick();
		assert.deepEqual(logs, ['load2 xyz', 'attach2 xyz']);
		assert.htmlEqual(
			target.querySelector('output.out2')?.innerHTML ?? '',
			'<b>done:abc</b><b>done:xyz2</b>'
		);

		logs.length = 0;

		// 3. Full filter drop with {:else} fallback
		load3.click();
		await tick();
		assert.deepEqual(logs, ['load3 xyz']);

		close3.click();
		await tick();
		raf.tick(10500);

		resolve3.click();
		await tick();
		raf.tick(15600);

		assert.deepEqual(logs, ['load3 xyz', 'detach3 a', 'fallback3']);
		assert.htmlEqual(target.querySelector('output.out3')?.innerHTML ?? '', '<em>none</em>');

		logs.length = 0;

		// 4. Offscreen fallback reused when resumed and still empty
		empty4.click();
		await tick();
		assert.deepEqual(logs, ['load_empty4']);

		close4.click();
		await tick();
		raf.tick(15700);

		resolve4.click();
		await tick();
		raf.tick(20800);

		assert.deepEqual(logs, ['load_empty4']);
		assert.htmlEqual(target.querySelector('output.out4')?.innerHTML ?? '', '<em>empty-done</em>');

		logs.length = 0;

		// 5. Next batch re-deselects ancestor: offscreen row is cleaned up and never attaches
		load5.click();
		await tick();
		assert.deepEqual(logs, ['load5 abc']);

		close5.click();
		await tick();
		raf.tick(20900);

		resolve5.click();
		await tick();

		// Still outroing (new outro started at t=20900), row must not have attached
		assert.deepEqual(logs, ['load5 abc']);
		assert.htmlEqual(target.querySelector('p.count5')?.innerHTML ?? '', '0');
		assert.htmlEqual(target.querySelector('output.out5')?.innerHTML ?? '', '');

		// Finishing the outro removes <output> cleanly
		raf.tick(26000);
		assert.equal(target.querySelector('output.out5'), null);

		// Reopening loads 'abc' fresh, confirming no stale offscreen item leaked
		logs.length = 0;
		reopen5.click();
		await tick();
		assert.deepEqual(logs, ['load5 abc']);

		resolve5b.click();
		await tick();
		assert.deepEqual(logs, ['load5 abc', 'attach5 abc']);
		assert.htmlEqual(target.querySelector('output.out5')?.innerHTML ?? '', '<b>done5b</b>');

		logs.length = 0;

		// 6. Unkeyed each resumed with partial filter drop (index 0 reused, index 1 cleaned up)
		load6.click();
		await tick();
		assert.deepEqual(logs, ['load6 abc', 'load6 xyz']);

		close6.click();
		await tick();
		raf.tick(26100);

		resolve6.click();
		await tick();
		raf.tick(31200);

		assert.deepEqual(logs, ['load6 abc', 'load6 xyz', 'attach6 abc']);
		assert.htmlEqual(target.querySelector('output.out6')?.innerHTML ?? '', '<b>u:abc</b>');

		logs.length = 0;

		// 7. Offscreen fallback dropped when resumed with non-empty selection
		empty7.click();
		await tick();
		assert.deepEqual(logs, ['load_empty7']);

		close7.click();
		await tick();
		raf.tick(31300);

		restore7.click();
		await tick();

		resolve7.click();
		await tick();
		raf.tick(36400);

		assert.deepEqual(logs, ['load_empty7']);
		assert.htmlEqual(target.querySelector('output.out7')?.innerHTML ?? '', '<b>a</b>');
	}
});
