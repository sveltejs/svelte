<script lang="ts">
	import List from './List.svelte';
	import Item from './Item.svelte';
	import Control from './Control.svelte';
	import Next from './Next.svelte';

	let visible = $state(true);
</script>

<button onclick={() => visible = !visible}>toggle</button>
<List>
	{#if visible}<Item class="selected" />{/if}
</List>
<List><div><Item class="selected" /></div></List>
<List />
<Control />
<Next />

<style>
	List:has(Item) { padding-left: 10px; }
	List:has(:is(Item, Missing)) { border-radius: 6px; }
	List:has(> Item.selected) { padding-right: 12px; }
	List:not(:has(Item)) { margin-left: 4px; }
	List:has([data-active]) { margin-right: 7px; }
	List > :has([data-active]) { margin-top: 9px; }
	List {
		&:has(> Item) { margin-bottom: 11px; }
	}
	Control:has(+ Next) { padding-top: 16px; }
	Control:has(> :enabled) + Next { padding-left: 17px; }
	Control:has(> :disabled) + Next { padding-right: 23px; }
</style>
