<script lang="ts">
	import Other from './SortableItem.svelte';
	import SortableList from './SortableList.svelte';
	import SortableItem from './SortableItem.svelte';
</script>

{#snippet row()}
	<SortableItem class="selected" />
	<Other />
{/snippet}

<SortableList {row}>
	<div><SortableItem /><Other /></div>
</SortableList>
<SortableItem class="selected" />

<style>
	SortableList SortableItem { padding: 7px; }
	SortableList > SortableItem { margin-bottom: 17px; }
	SortableList {
		SortableItem.selected { margin-left: 13px; }
		& SortableItem { margin-right: 11px; }
		> SortableItem { padding-bottom: 19px; }
	}
	SortableList SortableItem > article > strong { padding-left: 15px; }
	SortableList strong { letter-spacing: 3px; }
	SortableList > SortableItem, SortableList > Other { flex-grow: 2; }
	SortableList :is(SortableItem) { flex-shrink: 3; }
	SortableList :where(Other) { order: 4; }
	SortableList > Other, SortableList SortableItem { outline-offset: 5px; }
</style>
