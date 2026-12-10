<script lang="ts">
	import { flip } from 'svelte/animate';
	import { scale } from 'svelte/transition';

	let items = $state([0]);
</script>

<button onclick={() => items.unshift(items.length)}>Add item</button>

{#each items as item (item)}
	<div animate:flip in:scale={{ delay: 2000 }}>Item {item}</div>
{/each}
