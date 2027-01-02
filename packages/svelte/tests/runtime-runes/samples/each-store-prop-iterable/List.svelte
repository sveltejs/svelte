<script lang="ts">
	type Row = { id: number; count: number };
	let { items, ids }: { items: Row[]; ids: number[] } = $props();

	function visible() {
		return items.filter((row) => row.id > 0);
	}

	function* selected() {
		for (const i of ids) yield items[i];
	}
</script>

{#snippet show(rows: Row[])}
	{#each rows as row (row.id)}<b>{row.count}</b>{/each}
{/snippet}

<output>
	{#each visible() as row (row.id)}<b>{row.count}</b>{/each}
	{#each visible() as row (row)}<b>{row.count}</b>{/each}
	{@render show(items)}
	{#each selected() as row (row.id)}<b>{row.count}</b>{/each}
</output>
