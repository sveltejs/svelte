<script lang="ts">
	type Row = { id: number; count: number };
	let { items }: { items: Row[] } = $props();

	async function visible(rows: Row[]) {
		return rows.filter((row) => row.id > 0);
	}
</script>

<output>
	{#each items as row (row.id)}<b>{row.count}</b>{/each}
	{#each await visible(items) as row (row.id)}<b>{row.count}</b>{/each}
</output>
