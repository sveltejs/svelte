<script lang="ts">
	type Row = { id: number; count: number };
	let { items, data, editable = $bindable([]), filtered }: {
		items: Row[];
		data: { items: Row[] };
		editable: Row[];
		filtered: Row[];
	} = $props();
</script>

<button onclick={() => (editable = [])}>clear</button>

<output>{#each items as row (row.id)}<b>{row.count}</b>{/each}</output>
<output>{#each data.items as row (row.id)}<b>{row.count}</b>{/each}</output>
<output>{#each editable as row (row.id)}<b>{row.count}</b>{/each}</output>
<output>{#each editable.filter((row) => row.count !== 1) as row (row.id)}<b>{row.count}</b>{/each}</output>
<output>{#each filtered as row (row.id)}<b>{row.count}</b>{/each}</output>
