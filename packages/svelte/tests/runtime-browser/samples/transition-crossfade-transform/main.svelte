<script lang="ts">
	import { linear } from 'svelte/easing';
	import { crossfade } from 'svelte/transition';

	const [send, receive] = crossfade({ duration: 100, easing: linear });

	const transforms = [
		'none',
		'rotate(90deg)',
		'rotate(30deg)',
		'scale(2)',
		'translate(20px, 10px) rotate(45deg)'
	];

	let moved = $state(false);
</script>

<button onclick={() => (moved = !moved)}>move</button>

{#each transforms as transform, i}
	{#if moved}
		<div
			class="to"
			in:receive={{ key: i }}
			style:transform
			style="position: absolute; transform-origin: 10px 80%; box-sizing: border-box; border: 2px solid; padding: 3px; left: 300px; top: 200px; width: 120px; height: 60px"
		></div>
	{:else}
		<div
			class="from"
			out:send={{ key: i }}
			style:transform
			style="position: absolute; transform-origin: 10px 80%; left: 100px; top: 50px; width: 60px; height: 40px"
		></div>
	{/if}
{/each}

{#each ['rotate(180deg)', 'rotate(90deg)'] as transform}
	{#if moved}
		<svg
			class="to"
			in:receive={{ key: transform }}
			style:transform
			style="position: absolute; transform-origin: 10px 80%; border: 2px solid; left: 300px; top: 200px; width: 120px; height: 60px"
		></svg>
	{:else}
		<svg
			class="from"
			out:send={{ key: transform }}
			style:transform
			style="position: absolute; transform-origin: 10px 80%; left: 100px; top: 50px; width: 60px; height: 40px"
		></svg>
	{/if}
{/each}
