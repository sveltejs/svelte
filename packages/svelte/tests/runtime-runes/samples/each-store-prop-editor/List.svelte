<script lang="ts">
	import Editor from './Editor.svelte';

	type Row = { id: number; name: string };
	let { selected, items, settings = { enabled: true, ids: [] } }: {
		selected: Row;
		items: Row[];
		settings: { enabled: boolean; ids: number[] };
	} = $props();

	let visible = $derived(settings.enabled ? items : []);
</script>

<button onclick={() => (selected = { id: 2, name: 'local' })}>replace</button>
<Editor row={selected} />
{#each visible as row (row.id)}<Editor {row} />{/each}
{#each items.filter((item) => settings.ids.includes(item.id)) as row (row.id)}
	<Editor {row} />
{/each}
