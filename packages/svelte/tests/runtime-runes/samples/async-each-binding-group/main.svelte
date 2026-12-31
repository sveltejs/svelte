<script>
	let rows = $state([
		{ name: 'a', selected: [] },
		{ name: 'b', selected: [] }
	]);

	let resolve;
	function load(name) {
		if (name === 'c') return new Promise((r) => (resolve = r));
		return name;
	}
</script>

<button onclick={() => rows.unshift({ name: 'c', selected: ['x'] })}>add</button>
<button onclick={() => resolve?.('c')}>resolve</button>

<svelte:boundary>
	{#each rows as row (row.name)}
		<p>
			<input type="checkbox" value="x" bind:group={row.selected} />
			<input type="checkbox" value="y" bind:group={row.selected} />
			<span>{await load(row.name)}</span>: {row.selected.join(',')}
		</p>
	{/each}
	{#snippet pending()}loading{/snippet}
</svelte:boundary>
