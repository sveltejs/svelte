<script lang="ts">
	type Row = { id: number; count: number };
	let { items }: { items: Row[] } = $props();

	function format(row: Row) {
		console.log(row.id);
		return row.count;
	}
</script>

<output>
	{#each items as item (item.id)}<b>{format(item)}</b>{/each}
	{#each items as item (item)}<i>{item.count}</i>{/each}
</output>
