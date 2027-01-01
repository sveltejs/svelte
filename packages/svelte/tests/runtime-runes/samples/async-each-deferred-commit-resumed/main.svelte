<script lang="ts">
	import { fade } from 'svelte/transition';

	// 1. Exact sveltebot-app R2 repro: resumed each still selects 'abc'
	let open1 = $state(true);
	let rows1 = $state<string[]>([]);
	let resolve1: ((value: string) => void) | undefined;

	function load1(id: string) {
		console.log('load1 ' + id);
		return new Promise<string>((r) => (resolve1 = r));
	}

	// 2. Partial filter drop: keeps 'abc', drops 'xyz'
	let open2 = $state(true);
	let rows2 = $state<string[]>([]);
	const resolvers2 = new Map<string, (value: string) => void>();

	function load2(id: string) {
		console.log('load2 ' + id);
		return new Promise<string>((r) => resolvers2.set(id, r));
	}

	// 3. Full filter drop with {:else} fallback (from onscreen item -> offscreen dropped item -> fallback)
	let open3 = $state(true);
	let keep3 = $state(false);
	let rows3 = $state<string[]>(['a']);
	let resolve3: ((value: string) => void) | undefined;

	function load3(id: string) {
		console.log('load3 ' + id);
		return new Promise<string>((r) => (resolve3 = r));
	}

	// 4. Offscreen fallback reused when resumed and still empty
	let open4 = $state(true);
	let keep4 = $state(false);
	let rows4 = $state<string[]>(['x']);
	let resolve4: ((value: string) => void) | undefined;

	function load_empty4() {
		console.log('load_empty4');
		return new Promise<string>((r) => (resolve4 = r));
	}

	// 5. Next batch re-deselects ancestor before rerun: offscreen row must be cleaned up (no leak)
	let open5 = $state(true);
	let rows5 = $state<string[]>([]);
	let drop_on_commit5 = $state(false);
	let resolve5: ((value: string) => void) | undefined;

	function load5(id: string) {
		console.log('load5 ' + id);
		return new Promise<string>((r) => (resolve5 = r));
	}

	$effect(() => {
		if (drop_on_commit5 && rows5.length > 0) {
			rows5 = [];
		}
	});

	// 6. Unkeyed each resumed with partial filter drop (index 0 preserved, index 1 dropped)
	let open6 = $state(true);
	let rows6 = $state<string[]>([]);
	const resolvers6 = new Map<string, (value: string) => void>();

	function load6(id: string) {
		console.log('load6 ' + id);
		return new Promise<string>((r) => resolvers6.set(id, r));
	}

	// 7. Offscreen fallback with out:fade dropped when resumed with non-empty selection
	let open7 = $state(true);
	let keep7 = $state(false);
	let rows7 = $state<string[]>(['a']);
	let resolve7: ((value: string) => void) | undefined;

	function load_empty7() {
		console.log('load_empty7');
		return new Promise<string>((r) => (resolve7 = r));
	}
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

<p class="count1">{rows1.length}</p>
{#if rows1.length || open1}
	<output class="out1" out:fade={{ duration: 5000 }}>
		{#each rows1.filter((x) => open1 || x.startsWith('a')) as id (id)}
			{@const data = await load1(id)}
			<b>{data}</b>
		{/each}
	</output>
{/if}

<p class="count2">{rows2.length}</p>
{#if rows2.length || open2}
	<output class="out2" out:fade={{ duration: 5000 }}>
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
	<output class="out3" out:fade={{ duration: 5000 }}>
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
	<output class="out4" out:fade={{ duration: 5000 }}>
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
	<output class="out5" out:fade={{ duration: 5000 }}>
		{#each rows5.filter((x) => open5 || x.startsWith('a')) as id (id)}
			{@const data = await load5(id)}
			<b {@attach () => console.log('attach5 ' + id)}>{data}</b>
		{/each}
	</output>
{/if}

{#if rows6.length || open6}
	<output class="out6" out:fade={{ duration: 5000 }}>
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
