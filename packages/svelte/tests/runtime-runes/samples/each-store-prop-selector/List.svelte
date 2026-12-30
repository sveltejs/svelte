<script lang="ts">
	let { items, filter }: { items: { id: number }[]; filter: { limit: number } } = $props();

	function format(row: { id: number }) {
		console.log(row.id);
		return row.id;
	}
</script>

<output>{#each items.filter((row) => row.id <= filter.limit) as item (item.id)}<b>{format(item)}</b>{/each}</output>
