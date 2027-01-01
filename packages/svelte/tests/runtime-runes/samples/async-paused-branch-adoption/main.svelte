<script lang="ts">
	import { fork } from 'svelte';
	import { fade } from 'svelte/transition';

	// 1A. Sync boundary inside {#if inner} inside adopted PAUSED | INERT outer branch
	let outer1a = $state(true);
	let inner1a = $state(false);

	// 1B. Async boundary inside new {#each} item inside adopted PAUSED | INERT outer branch
	let outer1b = $state(true);
	let items1b = $state<string[]>([]);
	let out1b = $state<HTMLElement>();
	let resolve1b: ((v: string) => void) | undefined;

	function load1b(id: string) {
		return new Promise<string>((r) => (resolve1b = r));
	}

	$effect(() => {
		if (items1b.length) console.log('effect1b: ' + out1b?.textContent);
	});

	// 1C. Already-pending boundary with out:fade on pending snippet inside adopted PAUSED | INERT branch
	let outer1c = $state(true);
	const gate1c = Promise.withResolvers<string>();

	// 2. fork.discard() after skipped {#each} and {#if} commits must not wipe dv=null
	const initial2 = { id: 1, keys: ['a', 'b'] };
	let item2 = $state<{ id: number; keys: string[] } | null>(initial2);
	let count2 = $state(1);
	const gate2 = Promise.withResolvers<string>();
	let active_fork2: ReturnType<typeof fork> | undefined;

	// 3A. {@const val = await p} (blockers) + fork.discard() + later real commit
	let outer3a = $state(true);
	const p3a = Promise.withResolvers<string>();
	let div3a = $state<HTMLElement>();
	let active_fork3a: ReturnType<typeof fork> | undefined;

	$effect(() => {
		if (outer3a && div3a) console.log('effect3a: ' + div3a.textContent);
	});

	// 3B. {@const val = await p} (blockers) + deferred async batch cancelled before commit
	let outer3b = $state(true);
	let gate3b_mode = $state<'fast' | 'slow'>('fast');
	const p3b = Promise.withResolvers<string>();
	const slow3b = Promise.withResolvers<string>();

	// 3C. {#if await p1} (expressions) + nested await p2 + fork.discard() + real commit
	let outer3c = $state(true);
	const p3c1 = Promise.withResolvers<boolean>();
	const p3c2 = Promise.withResolvers<string>();
	let div3c = $state<HTMLElement>();
	let active_fork3c: ReturnType<typeof fork> | undefined;

	$effect(() => {
		if (outer3c && div3c) console.log('effect3c: ' + div3c.textContent);
	});

	// 3D. <p>{await p}</p> (template_effect) + fork.discard() + real commit
	let outer3d = $state(true);
	const p3d = Promise.withResolvers<string>();
	let p_el3d = $state<HTMLElement>();
	let active_fork3d: ReturnType<typeof fork> | undefined;

	$effect(() => {
		if (outer3d && p_el3d) console.log('effect3d: ' + p_el3d.textContent);
	});

	// 3E. Multi-runner blockers ({@const a = await p1} + {@const b = await p2}) + nested await p3
	let outer3e = $state(true);
	const p3e1 = Promise.withResolvers<string>();
	const p3e2 = Promise.withResolvers<string>();
	const p3e3 = Promise.withResolvers<string>();
	let div3e = $state<HTMLElement>();

	$effect(() => {
		if (outer3e && div3e) console.log('effect3e: ' + div3e.textContent);
	});
</script>

<!-- 1A controls -->
<button onclick={() => (outer1a = false)}>close1a</button>
<button
	onclick={() => {
		outer1a = true;
		inner1a = true;
	}}>reopen1a</button
>

<!-- 1B controls -->
<button onclick={() => (outer1b = false)}>close1b</button>
<button
	onclick={() => {
		outer1b = true;
		items1b = ['x'];
	}}>reopen1b</button
>
<button onclick={() => resolve1b?.('loaded:x')}>resolve1b</button>

<!-- 1C controls -->
<button onclick={() => (outer1c = false)}>close1c</button>
<button onclick={() => gate1c.resolve('ready1c')}>resolve1c</button>
<button onclick={() => (outer1c = true)}>reopen1c</button>

<!-- 2 controls -->
<button onclick={() => (count2 = 2)}>more2</button>
<button onclick={() => (item2 = null)}>hide2</button>
<button onclick={() => gate2.resolve('done2')}>resolve2</button>
<button onclick={() => (active_fork2 = fork(() => (item2 = initial2)))}>fork2</button>
<button onclick={() => active_fork2?.discard()}>discard2</button>
<button onclick={() => (item2 = initial2)}>show2</button>

<!-- 3A controls -->
<button onclick={() => (outer3a = false)}>close3a</button>
<button onclick={() => (active_fork3a = fork(() => (outer3a = true)))}>fork3a</button>
<button onclick={() => p3a.resolve('loaded3a')}>resolve3a</button>
<button onclick={() => active_fork3a?.discard()}>discard3a</button>
<button onclick={() => (outer3a = true)}>reopen3a</button>

<!-- 3B controls -->
<button onclick={() => (outer3b = false)}>close3b</button>
<button
	onclick={() => {
		outer3b = true;
		gate3b_mode = 'slow';
	}}>open_slow3b</button
>
<button onclick={() => p3b.resolve('loaded3b')}>resolve3b</button>
<button
	onclick={() => {
		outer3b = false;
		gate3b_mode = 'fast';
	}}>cancel3b</button
>

<!-- 3C controls -->
<button onclick={() => (outer3c = false)}>close3c</button>
<button onclick={() => (active_fork3c = fork(() => (outer3c = true)))}>fork3c</button>
<button onclick={() => p3c1.resolve(true)}>resolve3c1</button>
<button onclick={() => active_fork3c?.discard()}>discard3c</button>
<button onclick={() => (outer3c = true)}>reopen3c</button>
<button onclick={() => p3c2.resolve('nested3c')}>resolve3c2</button>

<!-- 3D controls -->
<button onclick={() => (outer3d = false)}>close3d</button>
<button onclick={() => (active_fork3d = fork(() => (outer3d = true)))}>fork3d</button>
<button onclick={() => p3d.resolve('text3d')}>resolve3d</button>
<button onclick={() => active_fork3d?.discard()}>discard3d</button>
<button onclick={() => (outer3d = true)}>reopen3d</button>

<!-- 3E controls -->
<button onclick={() => (outer3e = false)}>close3e</button>
<button onclick={() => p3e1.resolve('A')}>resolve3e1</button>
<button onclick={() => (outer3e = true)}>reopen3e</button>
<button onclick={() => p3e2.resolve('B')}>resolve3e2</button>
<button onclick={() => p3e3.resolve('C')}>resolve3e3</button>

<!-- 1A -->
{#if outer1a}
	<div class="out1a" out:fade={{ duration: 5000 }}>
		{#if inner1a}
			<svelte:boundary>
				{#snippet pending()}<p>loading1a</p>{/snippet}
				<p>hello1a</p>
			</svelte:boundary>
		{/if}
	</div>
{/if}

<!-- 1B -->
{#if outer1b}
	<div class="out1b" bind:this={out1b} out:fade={{ duration: 5000 }}>
		{#each items1b as id (id)}
			<svelte:boundary>
				{#snippet pending()}<p>loading1b</p>{/snippet}
				<p>{await load1b(id)}</p>
			</svelte:boundary>
		{/each}
	</div>
{/if}

<!-- 1C -->
{#if outer1c}
	<div class="out1c" out:fade={{ duration: 5000 }}>
		<svelte:boundary>
			{#snippet pending()}
				<p out:fade={{ duration: 5000 }} {@attach () => () => console.log('detach1c_pending')}>
					loading1c
				</p>
			{/snippet}
			<p>{await gate1c.promise}</p>
		</svelte:boundary>
	</div>
{/if}

<!-- 2 -->
{#if item2}
	<div class="out2" out:fade={{ duration: 5000 }}>
		<span class="each2"
			>{#each item2.keys.slice(0, count2) as k (item2.id + k)}<b>{k}</b>{/each}</span
		>
		<span class="if2"
			>{#if count2 > 1}<i>two</i>{:else}<i>one</i>{/if}</span
		>
	</div>
{/if}
{#if count2 > 1}<p class="res2">{await gate2.promise}</p>{/if}

<!-- 3A -->
<div class="wrap3a">
	<svelte:boundary>
		{#snippet pending()}<i>pending3a</i>{/snippet}
		{#if outer3a}
			{@const val = await p3a.promise}
			<div class="out3a" bind:this={div3a} out:fade={{ duration: 5000 }}>
				{#if val}<p>{val}</p>{/if}
			</div>
		{/if}
	</svelte:boundary>
</div>

<!-- 3B -->
<div class="wrap3b">
	<svelte:boundary>
		{#snippet pending()}<i>pending3b</i>{/snippet}
		{#if outer3b}
			{@const val = await p3b.promise}
			<div class="out3b" out:fade={{ duration: 5000 }}>
				{#if val}<p>{val}</p>{/if}
			</div>
		{/if}
	</svelte:boundary>
</div>
{#if gate3b_mode === 'slow'}<p class="gate3b">{await slow3b.promise}</p>{/if}

<!-- 3C -->
<div class="wrap3c">
	<svelte:boundary>
		{#snippet pending()}<i>pending3c</i>{/snippet}
		{#if outer3c}
			<div class="out3c" bind:this={div3c} out:fade={{ duration: 5000 }}>
				{#if await p3c1.promise}<p>{await p3c2.promise}</p>{/if}
			</div>
		{/if}
	</svelte:boundary>
</div>

<!-- 3D -->
<div class="wrap3d">
	<svelte:boundary>
		{#snippet pending()}<i>pending3d</i>{/snippet}
		{#if outer3d}
			<div class="out3d" out:fade={{ duration: 5000 }}>
				<p bind:this={p_el3d}>{await p3d.promise}</p>
			</div>
		{/if}
	</svelte:boundary>
</div>

<!-- 3E -->
<div class="wrap3e">
	<svelte:boundary>
		{#snippet pending()}<i>pending3e</i>{/snippet}
		{@const a = await p3e1.promise}
		{#if outer3e}
			{@const b = await p3e2.promise}
			<div class="out3e" bind:this={div3e} out:fade={{ duration: 5000 }}>
				{#if a && b}<p>{a}:{b}:{await p3e3.promise}</p>{/if}
			</div>
		{/if}
	</svelte:boundary>
</div>
