import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf, logs }) {
		await tick();

		const [
			close1a,
			reopen1a,
			close1b,
			reopen1b,
			resolve1b,
			close1c,
			resolve1c,
			reopen1c,
			more2,
			hide2,
			resolve2,
			fork2,
			discard2,
			show2,
			close3a,
			fork3a,
			resolve3a,
			discard3a,
			reopen3a,
			close3b,
			open_slow3b,
			resolve3b,
			cancel3b,
			close3c,
			fork3c,
			resolve3c1,
			discard3c,
			reopen3c,
			resolve3c2,
			close3d,
			fork3d,
			resolve3d,
			discard3d,
			reopen3d,
			close3e,
			resolve3e1,
			reopen3e,
			resolve3e2,
			resolve3e3
		] = target.querySelectorAll('button');

		// 1A. Sync boundary inside {#if inner} inside adopted PAUSED | INERT outer branch
		close1a.click();
		await tick();
		raf.tick(100);

		reopen1a.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out1a')?.innerHTML ?? '', '<p>hello1a</p>');

		// 1B. Async boundary inside new {#each} item inside adopted PAUSED | INERT outer branch
		logs.length = 0;
		close1b.click();
		await tick();
		raf.tick(200);

		reopen1b.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out1b')?.innerHTML ?? '', '<p>loading1b</p>');

		resolve1b.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out1b')?.innerHTML ?? '', '<p>loaded:x</p>');

		// 1C. Already-pending boundary with out:fade on pending snippet inside adopted PAUSED | INERT branch
		logs.length = 0;
		assert.htmlEqual(target.querySelector('div.out1c')?.innerHTML ?? '', '<p>loading1c</p>');

		close1c.click();
		await tick();
		raf.tick(300);

		resolve1c.click();
		await tick();
		assert.equal(target.querySelector('div.out1c')?.textContent?.trim(), 'loading1c');

		reopen1c.click();
		await tick();
		// Pending snippet's out:fade started (not immediately destroyed) alongside revealed content
		assert.equal(
			target.querySelector('div.out1c')?.textContent?.replace(/\s+/g, ''),
			'loading1cready1c'
		);
		assert.deepEqual(logs, []);

		raf.tick(5400);
		assert.htmlEqual(target.querySelector('div.out1c')?.innerHTML ?? '', '<p>ready1c</p>');
		assert.deepEqual(logs, ['detach1c_pending']);

		// 2. fork.discard() after skipped {#each} and {#if} commits must not leave DOM stale
		more2.click();
		await tick();

		hide2.click();
		await tick();
		raf.tick(5500);

		resolve2.click();
		await tick();
		assert.htmlEqual(target.querySelector('p.res2')?.innerHTML ?? '', 'done2');
		assert.htmlEqual(target.querySelector('span.each2')?.innerHTML ?? '', '<b>a</b>');
		assert.htmlEqual(target.querySelector('span.if2')?.innerHTML ?? '', '<i>one</i>');

		fork2.click();
		await tick();
		discard2.click();
		await tick();

		show2.click();
		await tick();
		assert.htmlEqual(target.querySelector('span.each2')?.innerHTML ?? '', '<b>a</b><b>b</b>');
		assert.htmlEqual(target.querySelector('span.if2')?.innerHTML ?? '', '<i>two</i>');

		// 3A. {@const val = await p} (blockers) + fork.discard() must not mutate live outroing DOM
		logs.length = 0;
		assert.htmlEqual(target.querySelector('div.wrap3a')?.innerHTML ?? '', '<i>pending3a</i>');

		close3a.click();
		await tick();
		raf.tick(5600);
		assert.htmlEqual(target.querySelector('div.out3a')?.innerHTML ?? '', '');

		fork3a.click();
		resolve3a.click();
		await tick();
		await tick();
		// Live outroing <div> must remain untouched while fork is uncommitted
		assert.htmlEqual(target.querySelector('div.out3a')?.innerHTML ?? '', '');

		discard3a.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out3a')?.innerHTML ?? '', '');
		assert.deepEqual(logs, []);

		// Real commit adopts the paused branch and mounts the resolved content before $effect runs
		reopen3a.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out3a')?.innerHTML ?? '', '<p>loaded3a</p>');
		assert.deepEqual(logs, ['effect3a: loaded3a']);

		// 3B. {@const val = await p} + deferred async batch cancelled must not mutate live outroing DOM
		assert.htmlEqual(target.querySelector('div.wrap3b')?.innerHTML ?? '', '<i>pending3b</i>');

		close3b.click();
		await tick();
		raf.tick(5700);
		assert.htmlEqual(target.querySelector('div.out3b')?.innerHTML ?? '', '');

		open_slow3b.click();
		await tick();
		resolve3b.click();
		await tick();
		await tick();
		// Deferred batch is still waiting on slow3b; live outroing <div> must remain untouched
		assert.htmlEqual(target.querySelector('div.out3b')?.innerHTML ?? '', '');

		cancel3b.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out3b')?.innerHTML ?? '', '');

		raf.tick(10800);
		assert.equal(target.querySelector('div.out3b'), null);

		// 3C. {#if await p1} + nested await p2 + fork.discard() + real commit waiting on p2
		logs.length = 0;
		assert.htmlEqual(target.querySelector('div.wrap3c')?.innerHTML ?? '', '<i>pending3c</i>');

		close3c.click();
		await tick();
		raf.tick(10900);
		assert.htmlEqual(target.querySelector('div.out3c')?.innerHTML ?? '', '');

		fork3c.click();
		resolve3c1.click();
		await tick();
		await tick();
		assert.htmlEqual(target.querySelector('div.out3c')?.innerHTML ?? '', '');

		discard3c.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out3c')?.innerHTML ?? '', '');
		assert.deepEqual(logs, []);

		// Real commit must wait for nested p3c2 before mounting into live DOM and running $effect
		reopen3c.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out3c')?.innerHTML ?? '', '');
		assert.deepEqual(logs, []);

		resolve3c2.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out3c')?.innerHTML ?? '', '<p>nested3c</p>');
		assert.deepEqual(logs, ['effect3c: nested3c']);

		// 3D. <p>{await p}</p> (template_effect) + fork.discard() + real commit
		logs.length = 0;
		assert.htmlEqual(target.querySelector('div.wrap3d')?.innerHTML ?? '', '<i>pending3d</i>');

		close3d.click();
		await tick();
		raf.tick(11000);
		assert.equal(target.querySelector('div.out3d p')?.textContent?.trim(), '');

		fork3d.click();
		resolve3d.click();
		await tick();
		await tick();
		assert.equal(target.querySelector('div.out3d p')?.textContent?.trim(), '');

		discard3d.click();
		await tick();
		assert.equal(target.querySelector('div.out3d p')?.textContent?.trim(), '');
		assert.deepEqual(logs, []);

		reopen3d.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out3d')?.innerHTML ?? '', '<p>text3d</p>');
		assert.deepEqual(logs, ['effect3d: text3d']);

		// 3E. Multi-runner blockers ({@const a = await p1} + {@const b = await p2}) + nested await p3
		logs.length = 0;
		assert.htmlEqual(target.querySelector('div.wrap3e')?.innerHTML ?? '', '<i>pending3e</i>');

		close3e.click();
		await tick();
		resolve3e1.click();
		await tick();
		raf.tick(11100);
		assert.htmlEqual(target.querySelector('div.out3e')?.innerHTML ?? '', '');

		reopen3e.click();
		await tick();
		resolve3e2.click();
		await tick();
		await tick();
		// Must still wait for nested p3e3 before committing and firing $effect
		assert.htmlEqual(target.querySelector('div.out3e')?.innerHTML ?? '', '');
		assert.deepEqual(logs, []);

		resolve3e3.click();
		await tick();
		assert.htmlEqual(target.querySelector('div.out3e')?.innerHTML ?? '', '<p>A:B:C</p>');
		assert.deepEqual(logs, ['effect3e: A:B:C']);
	}
});
