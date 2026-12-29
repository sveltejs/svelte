<script lang="ts">
	import { crossfade } from 'svelte/transition';

	const [send, receive] = crossfade({ duration: 100 });
	let moved = $state(false);
</script>

<button onclick={() => (moved = !moved)}>move</button>

{#if moved}
	<div in:receive={{ key: 'a' }} style="transform: rotate(90deg)"></div>
{:else}
	<div out:send={{ key: 'a' }} style="transform: matrix(0, 1, -1, 0, 0, 0)"></div>
{/if}
