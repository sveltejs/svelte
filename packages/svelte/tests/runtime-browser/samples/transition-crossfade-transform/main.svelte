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

{#each [['div', 'rotate(90deg)'], ['svg', 'rotate(90deg)'], ['div', 'rotateX(50deg) rotate(20deg)']] as [tag, transform]}
	{#if moved}
		<svelte:element
			this={tag}
			class="to"
			in:receive={{ key: tag + transform }}
			style:transform
			style="position: absolute; overflow: scroll; transform-origin: 3px 5px; border: 1.5px solid; padding: 1px 4px 3px 2px; left: 30px; top: 20px; width: 24.5px; height: 18.5px"
		></svelte:element>
	{:else}
		<svelte:element
			this={tag}
			class="from"
			out:send={{ key: tag + transform }}
			style:transform
			style="position: absolute; left: 10px; top: 50px; width: 490px; height: 490px"
		></svelte:element>
	{/if}
{/each}

{#if moved}
	<div
		class="to content-box"
		in:receive={{ key: 'content-box' }}
		style="left: 300px; top: 200px"
	></div>
{:else}
	<div
		class="from content-box"
		out:send={{ key: 'content-box' }}
		style="left: 100px; top: 50px"
	></div>
{/if}

<svg style="position: absolute; left: 0; top: 0; width: 500px; height: 500px">
	{#each [undefined, 'transform-box: fill-box; transform-origin: center'] as style, i}
		{#if moved}
			<svg
				class="to"
				in:receive={{ key: 'nested-' + i }}
				transform="translate(100, 50)"
				{style}
				viewBox="0 0 24 24"
				width="160"
				height="160"
			>
				<circle cx="12" cy="12" r="12" />
			</svg>
		{:else}
			<svg
				class="from"
				out:send={{ key: 'nested-' + i }}
				transform="translate(200, 100)"
				{style}
				viewBox="0 0 24 24"
				width="40"
				height="40"
			>
				<circle cx="12" cy="12" r="12" />
			</svg>
		{/if}
	{/each}
</svg>

<style>
	.content-box {
		position: absolute;
		width: 100px;
		padding: 10px 40px;
		transform-box: content-box;
		translate: -50% 0;
		transform: translateY(-8px);
	}
</style>
