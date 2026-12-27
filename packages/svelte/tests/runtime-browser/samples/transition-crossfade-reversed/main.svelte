<script lang="ts">
	import { linear } from 'svelte/easing';
	import { crossfade } from 'svelte/transition';

	const [send, receive] = crossfade({ duration: 100, easing: linear });

	let moved = $state(false);
</script>

<button onclick={() => (moved = !moved)}>move</button>

{#if moved}
	<div
		class="to"
		in:receive={{ key: 'a' }}
		out:send={{ key: 'a' }}
		style="position: absolute; left: 300px; top: 200px; width: 120px; height: 60px"
	></div>
{:else}
	<div
		class="from"
		in:receive={{ key: 'a' }}
		out:send={{ key: 'a' }}
		style="position: absolute; left: 100px; top: 50px; width: 60px; height: 40px"
	></div>
{/if}
