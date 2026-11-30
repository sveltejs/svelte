<script>
	let { items } = $props();
</script>

{#each items as item (item.id)}
	{const copy = item}
	{const label = item.label}
	{copy}{label}
{/each}
