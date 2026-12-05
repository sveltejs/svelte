<script lang="ts">
	import { fly } from 'svelte/transition';
	let { id, side }: { id: number; side: number } = $props();
</script>

{#key id}
	<p in:fly={{ x: side * 20, duration: 100 }}>same key {id}</p>
{/key}
{#key side}
	<p in:fly={{ x: side * 20, duration: 100 }}>changed key {side}</p>
{/key}
{#key id}
	<p in:fly|global={{ x: side * 20, duration: 100 }}>global {id}</p>
{/key}
