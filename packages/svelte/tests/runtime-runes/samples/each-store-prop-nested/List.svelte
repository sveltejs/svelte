<script lang="ts">
	let { items }: { items: { id: number; count: number }[] } = $props();
</script>

<output>
	<span>{items[0].count}</span>
	{#each items as row (row.id)}<b>{row.count}</b>{/each}
</output>
