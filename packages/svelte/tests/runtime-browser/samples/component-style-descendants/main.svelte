<script lang="ts">
	import SortableList from './SortableList.svelte';
	import SortableItem from './SortableItem.svelte';
</script>

{#snippet row()}
	<SortableItem class="selected" />
{/snippet}

<SortableList {row}>
	<div><SortableItem /></div>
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
</style>
