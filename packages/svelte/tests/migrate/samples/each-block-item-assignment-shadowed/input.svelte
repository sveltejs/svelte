<script>
	import { writable } from 'svelte/store';
	import Wrapper from './Wrapper.svelte';

	export let row = null;

	let items = ['a', 'b'];
	let children = ['a', 'b'];
	let numbers = [1, 2];
	let matrix = [['a', 'b']];
	const store = writable(['a', 'b']);
</script>

<p>{row}</p>

{#each items as item}
	<Wrapper>
		<input slot="i" bind:value={item} />
	</Wrapper>
{/each}

{#each matrix as row}
	{#each row as cell}
		<input bind:value={cell} />
	{/each}
{/each}

{#each items as item}
	<Wrapper let:items>
		<input bind:value={item} />
		{items}
	</Wrapper>
{/each}

{#each items as item, index}
	<Wrapper>
		<button slot="footer" let:index onclick={() => (item = index)}>{index}</button>
	</Wrapper>
{/each}

{#each $store as value}
	{#each numbers as store}
		<input bind:value />
		{store}
	{/each}
{/each}

{#each children as child}
	<Wrapper let:open>
		<input bind:value={child} />
		{open}
	</Wrapper>
{/each}

{#each numbers as number}
	<Wrapper>
		<input type="number" bind:value={number} />
		<p slot="numbers">numbers</p>
	</Wrapper>
{/each}

<Wrapper>
	{#each items as item}
		<input bind:value={item} />
	{/each}
	<p slot="items">items</p>
</Wrapper>
