<script lang="ts">
	import { fade } from 'svelte/transition';

	// 1. Exact sveltebot-app R2 & R3 #2 repro: resumed each still selects 'abc' + $effect reads DOM
	let open1 = $state(true);
	let rows1 = $state<string[]>([]);
	let out1 = $state<HTMLElement>();
	let resolve1: ((value: string) => void) | undefined;

	function load1(id: string) {
		console.log('load1 ' + id);
		return new Promise<string>((r) => (resolve1 = r));
	}

	$effect(() => {
		if (rows1.length) console.log('effect1: ' + out1?.textContent);
	});

	// 2. Partial filter drop: keeps 'abc', drops 'xyz' + $effect reads DOM
	let open2 = $state(true);
	let rows2 = $state<string[]>([]);
	let out2 = $state<HTMLElement>();
	const resolvers2 = new Map<string, (value: string) => void>();

	function load2(id: string) {
		console.log('load2 ' + id);
		return new Promise<string>((r) => resolvers2.set(id, r));
	}

	$effect(() => {
		if (rows2.length) console.log('effect2: ' + out2?.textContent);
	});

	// 3. Full filter drop with {:else} fallback (from onscreen item -> offscreen dropped item -> fallback)
	let open3 = $state(true);
	let keep3 = $state(false);
	let rows3 = $state<string[]>(['a']);
	let out3 = $state<HTMLElement>();
	let resolve3: ((value: string) => void) | undefined;

	function load3(id: string) {
		console.log('load3 ' + id);
		return new Promise<string>((r) => (resolve3 = r));
	}

	$effect(() => {
		if (keep3) console.log('effect3: ' + out3?.textContent);
	});

	// 4. Offscreen fallback reused when resumed and still empty + $effect reads DOM
	let open4 = $state(true);
	let keep4 = $state(false);
	let rows4 = $state<string[]>(['x']);
	let out4 = $state<HTMLElement>();
	let resolve4: ((value: string) => void) | undefined;

	function load_empty4() {
		console.log('load_empty4');
		return new Promise<string>((r) => (resolve4 = r));
	}

	$effect(() => {
		if (keep4) console.log('effect4: ' + out4?.textContent);
	});

	// 5. User $effect observes committed row then immediately clears rows (re-starting outro)
	let open5 = $state(true);
	let rows5 = $state<string[]>([]);
	let out5 = $state<HTMLElement>();
	let drop_on_commit5 = $state(false);
	let resolve5: ((value: string) => void) | undefined;

	function load5(id: string) {
		console.log('load5 ' + id);
		return new Promise<string>((r) => (resolve5 = r));
	}

	$effect(() => {
		if (drop_on_commit5 && rows5.length > 0) {
			console.log('effect5: ' + out5?.textContent);
			rows5 = [];
		}
	});

	// 6. Unkeyed each resumed with partial filter drop (index 0 preserved, index 1 dropped) + $effect
	let open6 = $state(true);
	let rows6 = $state<string[]>([]);
	let out6 = $state<HTMLElement>();
	const resolvers6 = new Map<string, (value: string) => void>();

	function load6(id: string) {
		console.log('load6 ' + id);
		return new Promise<string>((r) => resolvers6.set(id, r));
	}

	$effect(() => {
		if (rows6.length) console.log('effect6: ' + out6?.textContent);
	});

	// 7. Offscreen fallback with out:fade dropped when resumed with non-empty selection
	let open7 = $state(true);
	let keep7 = $state(false);
	let rows7 = $state<string[]>(['a']);
	let resolve7: ((value: string) => void) | undefined;

	function load_empty7() {
		console.log('load_empty7');
		return new Promise<string>((r) => (resolve7 = r));
	}

	// 8. Exact sveltebot-app R3 #1 repro: short-circuited `open || rows.length` + $effect reads DOM
	let open8 = $state(true);
	let rows8 = $state<string[]>([]);
	let out8 = $state<HTMLElement>();
	let resolve8: ((value: string) => void) | undefined;

	function load8(id: string) {
		console.log('load8 ' + id);
		return new Promise<string>((r) => (resolve8 = r));
	}

	$effect(() => {
		if (rows8.length) console.log('effect8: ' + out8?.textContent);
	});

	// 9. Short-circuited `open || rows.length` with filter adding a new async row alongside kept row
	let open9 = $state(true);
	let rows9 = $state<string[]>([]);
	let out9 = $state<HTMLElement>();
	const resolvers9 = new Map<string, (value: string) => void>();

	function load9(id: string) {
		console.log('load9 ' + id);
		return new Promise<string>((r) => resolvers9.set(id, r));
	}

	$effect(() => {
		if (rows9.length) console.log('effect9: ' + out9?.textContent);
	});

	// 10. Short-circuited `open || keep` removing an already-mounted item with out:fade during reversal
	let open10 = $state(true);
	let keep10 = $state(false);
	let rows10 = $state<string[]>(['old']);
	let out10 = $state<HTMLElement>();
	let resolve10: ((value: string) => void) | undefined;

	function load10(id: string) {
		console.log('load10 ' + id);
		return new Promise<string>((r) => (resolve10 = r));
	}

	$effect(() => {
		if (keep10) console.log('effect10: ' + out10?.textContent);
	});
</script>

<button onclick={() => (rows1 = ['abc'])}>load1</button>
<button onclick={() => (open1 = false)}>close1</button>
<button onclick={() => resolve1?.('done')}>resolve1</button>

<button onclick={() => (rows2 = ['abc', 'xyz'])}>load2</button>
<button onclick={() => (open2 = false)}>close2</button>
<button
	onclick={() => {
		resolvers2.get('abc')?.('done:abc');
		resolvers2.get('xyz')?.('done:xyz');
	}}>resolve2</button
>
<button onclick={() => (open2 = true)}>reopen2</button>
<button onclick={() => resolvers2.get('xyz')?.('done:xyz2')}>resolve2b</button>

<button
	onclick={() => {
		keep3 = true;
		rows3 = ['xyz'];
	}}>load3</button
>
<button onclick={() => (open3 = false)}>close3</button>
<button onclick={() => resolve3?.('done:xyz')}>resolve3</button>

<button
	onclick={() => {
		keep4 = true;
		rows4 = [];
	}}>empty4</button
>
<button onclick={() => (open4 = false)}>close4</button>
<button onclick={() => resolve4?.('empty-done')}>resolve4</button>

<button
	onclick={() => {
		drop_on_commit5 = true;
		rows5 = ['abc'];
	}}>load5</button
>
<button onclick={() => (open5 = false)}>close5</button>
<button onclick={() => resolve5?.('done5')}>resolve5</button>
<button
	onclick={() => {
		drop_on_commit5 = false;
		open5 = true;
		rows5 = ['abc'];
	}}>reopen5</button
>
<button onclick={() => resolve5?.('done5b')}>resolve5b</button>

<button onclick={() => (rows6 = ['abc', 'xyz'])}>load6</button>
<button onclick={() => (open6 = false)}>close6</button>
<button
	onclick={() => {
		resolvers6.get('abc')?.('u:abc');
		resolvers6.get('xyz')?.('u:xyz');
	}}>resolve6</button
>

<button
	onclick={() => {
		keep7 = true;
		rows7 = [];
	}}>empty7</button
>
<button onclick={() => (open7 = false)}>close7</button>
<button onclick={() => (rows7 = ['a'])}>restore7</button>
<button onclick={() => resolve7?.('empty7-done')}>resolve7</button>

<button onclick={() => (rows8 = ['abc'])}>load8</button>
<button onclick={() => (open8 = false)}>close8</button>
<button onclick={() => resolve8?.('done')}>resolve8</button>

<button onclick={() => (rows9 = ['abc'])}>load9</button>
<button onclick={() => (open9 = false)}>close9</button>
<button onclick={() => resolvers9.get('abc')?.('done:abc')}>resolve9a</button>
<button onclick={() => resolvers9.get('def')?.('done:def')}>resolve9b</button>

<button
	onclick={() => {
		keep10 = true;
		rows10 = ['abc'];
	}}>load10</button
>
<button onclick={() => (open10 = false)}>close10</button>
<button onclick={() => resolve10?.('done10')}>resolve10</button>

<p class="count1">{rows1.length}</p>
{#if rows1.length || open1}
	<output class="out1" bind:this={out1} out:fade={{ duration: 5000 }}>
		{#each rows1.filter((x) => open1 || x.startsWith('a')) as id (id)}
			{@const data = await load1(id)}
			<b>{data}</b>
		{/each}
	</output>
{/if}

<p class="count2">{rows2.length}</p>
{#if rows2.length || open2}
	<output class="out2" bind:this={out2} out:fade={{ duration: 5000 }}>
		{#each rows2.filter((x) => open2 || x.startsWith('a')) as id (id)}
			{@const data = await load2(id)}
			<b
				{@attach () => {
					console.log('attach2 ' + id);
					return () => console.log('detach2 ' + id);
				}}>{data}</b
			>
		{/each}
	</output>
{/if}

{#if keep3 || open3}
	<output class="out3" bind:this={out3} out:fade={{ duration: 5000 }}>
		{#each rows3.filter((x) => open3 || x.startsWith('a')) as id (id)}
			{#if id === 'a'}
				<b {@attach () => () => console.log('detach3 ' + id)}>init:a</b>
			{:else}
				{@const data = await load3(id)}
				<b {@attach () => () => console.log('detach3 ' + id)}>{data}</b>
			{/if}
		{:else}
			<em {@attach () => console.log('fallback3')}>none</em>
		{/each}
	</output>
{/if}

{#if keep4 || open4}
	<output class="out4" bind:this={out4} out:fade={{ duration: 5000 }}>
		{#each rows4.filter((x) => open4 || x.startsWith('a')) as id (id)}
			<b>{id}</b>
		{:else}
			{@const msg = await load_empty4()}
			<em>{msg}</em>
		{/each}
	</output>
{/if}

<p class="count5">{rows5.length}</p>
{#if rows5.length || open5}
	<output class="out5" bind:this={out5} out:fade={{ duration: 5000 }}>
		{#each rows5.filter((x) => open5 || x.startsWith('a')) as id (id)}
			{@const data = await load5(id)}
			<b
				{@attach () => {
					console.log('attach5 ' + id);
					return () => console.log('detach5 ' + id);
				}}>{data}</b
			>
		{/each}
	</output>
{/if}

{#if rows6.length || open6}
	<output class="out6" bind:this={out6} out:fade={{ duration: 5000 }}>
		{#each rows6.filter((x) => open6 || x.startsWith('a')) as id}
			{@const data = await load6(id)}
			<b {@attach () => console.log('attach6 ' + id)}>{data}</b>
		{/each}
	</output>
{/if}

{#if keep7 || open7}
	<output class="out7" out:fade={{ duration: 5000 }}>
		{#each rows7 as id (id)}
			<b>{id}</b>
		{:else}
			{@const msg = await load_empty7()}
			<em out:fade={{ duration: 5000 }} {@attach () => console.log('fallback7')}>{msg}</em>
		{/each}
	</output>
{/if}

<p class="count8">{rows8.length}</p>
{#if open8 || rows8.length}
	<output class="out8" bind:this={out8} out:fade={{ duration: 5000 }}>
		{#each rows8 as id (id)}
			{@const data = await load8(id)}
			<b>{data}</b>
		{/each}
	</output>
{/if}

<p class="count9">{rows9.length}</p>
{#if open9 || rows9.length}
	<output class="out9" bind:this={out9} out:fade={{ duration: 5000 }}>
		{#each open9 ? rows9 : [...rows9, 'def'] as id (id)}
			{@const data = await load9(id)}
			<b>{data}</b>
		{/each}
	</output>
{/if}

<p class="count10">{rows10.length}</p>
{#if open10 || keep10}
	<output class="out10" bind:this={out10} out:fade={{ duration: 5000 }}>
		{#each rows10 as id (id)}
			<b out:fade={{ duration: 5000 }} {@attach () => () => console.log('detach10 ' + id)}
				>{#if id === 'old'}old{:else}{await load10(id)}{/if}</b
			>
		{/each}
	</output>
{/if}
