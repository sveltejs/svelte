<script lang="ts">
	import { fade } from 'svelte/transition';

	const initial = { id: 1, keys: ['a', 'b'] };
	let item = $state<{ id: number; keys: string[] } | null>(initial);
	let count = $state(1);
	const gate1 = Promise.withResolvers<string>();

	let keep2 = $state(false);
	let show2 = $state(true);
	let count2 = $state(1);
	const gate2 = Promise.withResolvers<string>();

	let keep3 = $state(false);
	let show3 = $state(true);
	let count3 = $state(1);
	const gate3 = Promise.withResolvers<string>();

	let keep4 = $state(false);
	let show4 = $state(true);
	let show_inner4 = $state(false);
	let count4 = $state(2);
	const gate4 = Promise.withResolvers<string>();

	let keep5 = $state(false);
	let show5 = $state(true);
	let groups5 = $state([1]);
	let count5 = $state(2);
	const gate5 = Promise.withResolvers<string>();

	let show6 = $state(true);
	let count6 = $state(1);
	const gate6 = Promise.withResolvers<string>();
</script>

<button onclick={() => (count = 2)}>more</button>
<button onclick={() => (item = null)}>hide</button>
<button onclick={() => (item = initial)}>show</button>
<button onclick={() => gate1.resolve('done')}>resolve</button>

<button
	onclick={() => {
		keep2 = true;
		count2 = 2;
	}}>keep2</button
>
<button onclick={() => (show2 = false)}>hide2</button>
<button onclick={() => gate2.resolve('done2')}>resolve2</button>

<button
	onclick={() => {
		keep3 = true;
		count3 = 2;
	}}>keep3</button
>
<button onclick={() => (show3 = false)}>hide3</button>
<button onclick={() => (count3 = 3)}>more3</button>
<button onclick={() => gate3.resolve('done3')}>resolve3</button>

<button
	onclick={() => {
		keep4 = true;
		show_inner4 = true;
	}}>keep4</button
>
<button onclick={() => (show4 = false)}>hide4</button>
<button onclick={() => (count4 = 3)}>more4</button>
<button onclick={() => gate4.resolve('done4')}>resolve4</button>
<button onclick={() => (count4 = 4)}>more4b</button>

<button
	onclick={() => {
		keep5 = true;
		groups5 = [1, 2];
	}}>keep5</button
>
<button onclick={() => (show5 = false)}>hide5</button>
<button onclick={() => (count5 = 3)}>more5</button>
<button onclick={() => gate5.resolve('done5')}>resolve5</button>
<button onclick={() => (count5 = 4)}>more5b</button>

<button onclick={() => (count6 = 2)}>more6</button>
<button onclick={() => (show6 = false)}>hide6</button>
<button onclick={() => (show6 = true)}>show6</button>
<button onclick={() => gate6.resolve('done6')}>resolve6</button>
<button onclick={() => (count6 = 3)}>more6b</button>

{#if item}
	<output class="deselected" out:fade={{ duration: 5000 }}>
		<span class="keyed"
			>{#each item.keys.slice(0, count) as key (item.id + key)}<b>{key}</b>{/each}</span
		>
		<span class="unkeyed">{#each item.keys.slice(0, count) as key}<i>{key}</i>{/each}</span>
		<span class="fallback"
			>{#each count === 1 ? ['x'] : [] as x}<em>{x}</em>{:else}<u
					{@attach () => console.log('empty')}>!</u
				>{/each}</span
		>
	</output>
{/if}
{#if count > 1}<p class="res1">{await gate1.promise}</p>{/if}

{#if keep2 || show2}
	<output class="reversed" out:fade={{ duration: 5000 }}>
		{#each ['a', 'b'].slice(0, count2) as key (key)}<b>{key}</b>{/each}
	</output>
{/if}
{#if count2 > 1}<p class="res2">{await gate2.promise}</p>{/if}

{#if keep3 || show3}
	<output class="reversed-stale" out:fade={{ duration: 5000 }}>
		{#each ['a', 'b', 'c'].slice(0, count3) as key (key)}<b>{key}</b>{/each}
	</output>
{/if}
{#if count3 > 1}<p class="res3">{await gate3.promise}</p>{/if}

{#if keep4 || show4}
	<output class="nested-if" out:fade={{ duration: 5000 }}>
		{#if show_inner4}
			{#each ['a', 'b', 'c', 'd'].slice(0, count4) as key (key)}<b>{key}</b>{/each}
		{/if}
	</output>
{/if}
{#if keep4}<p class="res4">{await gate4.promise}</p>{/if}

{#if keep5 || show5}
	<output class="nested-each" out:fade={{ duration: 5000 }}>
		{#each groups5 as group (group)}
			<span data-group={group}
				>{#each ['a', 'b', 'c', 'd'].slice(0, count5) as key (key)}<b>{key}</b>{/each}</span
			>
		{/each}
	</output>
{/if}
{#if keep5}<p class="res5">{await gate5.promise}</p>{/if}

{#if show6}
	<output class="reversed-before-resolve" out:fade={{ duration: 5000 }}>
		{#each ['a', 'b', 'c'].slice(0, count6) as key (key)}<b>{key}</b>{/each}
	</output>
{/if}
{#if count6 > 1}<p class="res6">{await gate6.promise}</p>{/if}
