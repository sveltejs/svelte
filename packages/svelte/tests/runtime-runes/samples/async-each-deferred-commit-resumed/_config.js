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
			resolve7,
			load8,
			close8,
			resolve8,
			load9,
			close9,
			resolve9a,
			resolve9b,
			load10,
			close10,
			resolve10
		] = target.querySelectorAll('button');

		// 1. Exact sveltebot-app R2 & R3 #2 repro: Load -> Close -> Resolve before fade ends
		load1.click();
		await tick();
		assert.deepEqual(logs, ['load1 abc']);

		close1.click();
		await tick();
		raf.tick(100);

		resolve1.click();
		await tick();
		raf.tick(5200);

		assert.deepEqual(logs, ['load1 abc', 'effect1: done']);
		assert.htmlEqual(target.querySelector('p.count1')?.innerHTML ?? '', '1');
		assert.htmlEqual(target.querySelector('output.out1')?.innerHTML ?? '', '<b>done</b>');

		logs.length = 0;

		// 2. Partial filter drop: 'abc' reused without re-fetch, 'xyz' cleaned up, $effect sees 'done:abc'
		load2.click();
		await tick();
		assert.deepEqual(logs, ['load2 abc', 'load2 xyz']);

		close2.click();
		await tick();
		raf.tick(5300);

		resolve2.click();
		await tick();
		raf.tick(10400);

		assert.deepEqual(logs, ['load2 abc', 'load2 xyz', 'attach2 abc', 'effect2: done:abc']);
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

		// 3. Full filter drop with {:else} fallback + $effect sees fallback DOM
		load3.click();
		await tick();
		assert.deepEqual(logs, ['load3 xyz']);

		close3.click();
		await tick();
		raf.tick(10500);

		resolve3.click();
		await tick();
		raf.tick(15600);

		assert.deepEqual(logs, ['load3 xyz', 'detach3 a', 'fallback3', 'effect3: none']);
		assert.htmlEqual(target.querySelector('output.out3')?.innerHTML ?? '', '<em>none</em>');

		logs.length = 0;

		// 4. Offscreen fallback reused when resumed and still empty + $effect sees fallback DOM
		empty4.click();
		await tick();
		assert.deepEqual(logs, ['load_empty4']);

		close4.click();
		await tick();
		raf.tick(15700);

		resolve4.click();
		await tick();
		raf.tick(20800);

		assert.deepEqual(logs, ['load_empty4', 'effect4: empty-done']);
		assert.htmlEqual(target.querySelector('output.out4')?.innerHTML ?? '', '<em>empty-done</em>');

		logs.length = 0;

		// 5. User $effect observes committed row then immediately clears rows (re-starting outro)
		load5.click();
		await tick();
		assert.deepEqual(logs, ['load5 abc']);

		close5.click();
		await tick();
		raf.tick(20900);

		resolve5.click();
		await tick();

		// Committed row attached and observed by $effect, then $effect cleared rows5 to start outro
		assert.deepEqual(logs, ['load5 abc', 'attach5 abc', 'effect5: done5']);
		assert.htmlEqual(target.querySelector('p.count5')?.innerHTML ?? '', '0');
		assert.htmlEqual(target.querySelector('output.out5')?.innerHTML ?? '', '<b>done5</b>');

		// Finishing the outro removes <output> cleanly and detaches the row
		raf.tick(26000);
		assert.equal(target.querySelector('output.out5'), null);
		assert.deepEqual(logs, ['load5 abc', 'attach5 abc', 'effect5: done5', 'detach5 abc']);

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

		// 6. Unkeyed each resumed with partial filter drop + $effect sees 'u:abc'
		load6.click();
		await tick();
		assert.deepEqual(logs, ['load6 abc', 'load6 xyz']);

		close6.click();
		await tick();
		raf.tick(26100);

		resolve6.click();
		await tick();
		raf.tick(31200);

		assert.deepEqual(logs, ['load6 abc', 'load6 xyz', 'attach6 abc', 'effect6: u:abc']);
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

		logs.length = 0;

		// 8. Exact sveltebot-app R3 #1 repro: short-circuited `open || rows.length` + $effect
		load8.click();
		await tick();
		assert.deepEqual(logs, ['load8 abc']);

		close8.click();
		await tick();
		raf.tick(36500);

		resolve8.click();
		await tick();
		raf.tick(41600);

		assert.deepEqual(logs, ['load8 abc', 'effect8: done']);
		assert.htmlEqual(target.querySelector('p.count8')?.innerHTML ?? '', '1');
		assert.htmlEqual(target.querySelector('output.out8')?.innerHTML ?? '', '<b>done</b>');

		logs.length = 0;

		// 9. Short-circuited `open || rows.length` with filter adding a new async row alongside kept row
		load9.click();
		await tick();
		assert.deepEqual(logs, ['load9 abc']);

		close9.click();
		await tick();
		raf.tick(41700);
		// Rebase adopts <output> and runs {#each} with open9=false, starting load9('def') without re-fetching 'abc'
		assert.deepEqual(logs, ['load9 abc', 'load9 def']);

		// Resolving 'abc' alone must keep batch deferred until 'def' also resolves
		resolve9a.click();
		await tick();
		assert.deepEqual(logs, ['load9 abc', 'load9 def']);
		assert.htmlEqual(target.querySelector('p.count9')?.innerHTML ?? '', '0');

		// Resolving 'def' commits both together before $effect runs
		resolve9b.click();
		await tick();
		raf.tick(46800);

		assert.deepEqual(logs, ['load9 abc', 'load9 def', 'effect9: done:abcdone:def']);
		assert.htmlEqual(target.querySelector('p.count9')?.innerHTML ?? '', '1');
		assert.htmlEqual(
			target.querySelector('output.out9')?.innerHTML ?? '',
			'<b>done:abc</b><b>done:def</b>'
		);

		logs.length = 0;

		// 10. Short-circuited `open || keep` removing an already-mounted item with out:fade during reversal
		load10.click();
		await tick();
		assert.deepEqual(logs, ['load10 abc']);

		close10.click();
		await tick();
		raf.tick(46900);

		resolve10.click();
		await tick();

		// Parent resumed first, then each inserted 'done10' and started out:fade on 'old'
		assert.deepEqual(logs, ['load10 abc', 'effect10: done10old']);
		assert.equal(target.querySelector('output.out10')?.textContent, 'done10old');

		// Mid-outro: 'old' is still transitioning out (not aborted and not stuck)
		raf.tick(47000);
		assert.deepEqual(logs, ['load10 abc', 'effect10: done10old']);
		assert.equal(target.querySelector('output.out10')?.textContent, 'done10old');

		// After 'old' finishes its 5000ms outro, it detaches cleanly leaving only 'done10'
		raf.tick(52100);
		assert.deepEqual(logs, ['load10 abc', 'effect10: done10old', 'detach10 old']);
		assert.htmlEqual(target.querySelector('output.out10')?.innerHTML ?? '', '<b>done10</b>');
	}
});
