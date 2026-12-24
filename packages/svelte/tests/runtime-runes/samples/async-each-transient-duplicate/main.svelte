<script lang="ts">
	let current = $state('a');
	const other = $derived(await Promise.resolve(current === 'a' ? 'b' : 'a'));
	const items = $derived([current.toLowerCase(), other]);
</script>

<button onclick={() => current = 'A'}>duplicate</button>

<svelte:boundary>
	{#each items as item (item)}
		<button onclick={() => current = item}>{item}</button>
	{/each}

	{#snippet failed(error)}
		<p>{error.message}</p>
	{/snippet}
</svelte:boundary>
