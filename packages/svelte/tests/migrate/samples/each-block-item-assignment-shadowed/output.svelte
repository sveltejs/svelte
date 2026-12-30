<script>
	import { writable } from 'svelte/store';
	import Wrapper from './Wrapper.svelte';

	/**
	 * @typedef {Object} Props
	 * @property {any} [row]
	 */

	/** @type {Props} */
	let { row = null } = $props();

	let items = $state(['a', 'b']);
	let children = $state(['a', 'b']);
	let numbers = $state([1, 2]);
	let matrix = [['a', 'b']];
	const store = writable(['a', 'b']);
</script>

<p>{row}</p>

{#each items as item, i_1}
	<Wrapper>
		{#snippet i()}
				<input bind:value={items[i_1]} />
			{/snippet}
	</Wrapper>
{/each}

{#each matrix as row}
	{#each row as cell, i_2}
		<input bind:value={row[i_2]} />
	{/each}
{/each}

<!-- @migration-task: migrate this each block by hand, `item` is reassigned or bound, which runes mode does not allow -->
{#each items as item}
	<Wrapper>
		{#snippet children({ items })}
				<input bind:value={item} />
			{items}
					{/snippet}
		</Wrapper>
{/each}

<!-- @migration-task: migrate this each block by hand, `item` is reassigned or bound, which runes mode does not allow -->
{#each items as item, index}
	<Wrapper>
		{#snippet footer({ index })}
				<button onclick={() => (item = index)}>{index}</button>
			{/snippet}
	</Wrapper>
{/each}

<!-- @migration-task: migrate this each block by hand, `value` is reassigned or bound, which runes mode does not allow -->
{#each $store as value}
	{#each numbers as store}
		<input bind:value />
		{store}
	{/each}
{/each}

<!-- @migration-task: migrate this each block by hand, `child` is reassigned or bound, which runes mode does not allow -->
{#each children as child}
	<Wrapper>
		{#snippet children({ open })}
				<input bind:value={child} />
			{open}
					{/snippet}
		</Wrapper>
{/each}

<!-- @migration-task: migrate this each block by hand, `number` is reassigned or bound, which runes mode does not allow -->
{#each numbers as number}
	<Wrapper>
		<input type="number" bind:value={number} />
		{#snippet numbers()}
				<p>numbers</p>
			{/snippet}
	</Wrapper>
{/each}

<Wrapper>
	<!-- @migration-task: migrate this each block by hand, `item` is reassigned or bound, which runes mode does not allow -->
	{#each items as item}
		<input bind:value={item} />
	{/each}
	{#snippet items()}
		<p>items</p>
	{/snippet}
</Wrapper>