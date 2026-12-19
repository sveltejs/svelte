<script lang="ts">
	import { flip } from 'svelte/animate';
	import { scale } from 'svelte/transition';

	let items = $state([0]);
	let transformed_items = $state([0, 1]);
</script>

<button class="add" onclick={() => items.unshift(items.length)}>Add item</button>

<div class="list">
	{#each items as item (item)}
		<div class="item" animate:flip in:scale={{ duration: 400 }}>Item {item}</div>
	{/each}
</div>

<button class="swap" onclick={() => transformed_items.reverse()}>Swap</button>

<div class="transformed" style="transform: matrix(0, 0.5, -0.5, 0, 0, 0); zoom: 2;">
	{#each transformed_items as item (item)}
		<div class="transformed-item" animate:flip>Transformed {item}</div>
	{/each}
</div>
