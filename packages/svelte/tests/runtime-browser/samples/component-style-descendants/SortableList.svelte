<script lang="ts">
	import type { Snippet } from 'svelte';
	import SortableItem from './SortableItem.svelte';
	let { children, row }: { children: Snippet; row: Snippet } = $props();
</script>

<section>
	{@render children()}
	<SortableItem class="selected" />
</section>
{@render row()}

<style>
	SortableItem { margin-top: 9px; }
</style>
