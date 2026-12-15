<script>
	let items = $state([1]);
</script>

<button onclick={() => items.push(1)}>add</button>

<svelte:boundary>
	<p>{await items.length}</p>
	{#snippet pending()}{/snippet}
</svelte:boundary>

{#each items as item (item)}
	<span>{item}</span>
{/each}
