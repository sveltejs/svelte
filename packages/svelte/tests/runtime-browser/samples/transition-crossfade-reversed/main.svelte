<script lang="ts">
	import { linear } from 'svelte/easing';
	import { crossfade } from 'svelte/transition';

	const [send, receive] = crossfade({ duration: 100, easing: linear });

	let moved = $state(false);
</script>

<button onclick={() => (moved = !moved)}>move</button>

{#each ['a', 'b'] as key}
	{#if moved}
		<div
			class={['to', { transformed: key === 'b' }]}
			in:receive={{ key }}
			out:send={{ key }}
			style="position: absolute; left: 300px; top: 200px; width: 120px; height: 60px"
		></div>
	{:else}
		<div
			class={['from', { transformed: key === 'b' }]}
			in:receive={{ key }}
			out:send={{ key }}
			style="position: absolute; left: 100px; top: 50px; width: 60px; height: 40px"
		></div>
	{/if}
{/each}

<style>
	.transformed {
		transform-box: content-box;
		transform-origin: 3px 5px;
		transform: rotate(30deg);
		border: 4px solid;
		padding: 2px 7px 11px 13px;
	}
</style>
