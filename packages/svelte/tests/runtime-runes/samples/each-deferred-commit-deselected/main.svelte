<script lang="ts">
	import { fade } from 'svelte/transition';

	let item = $state<{ keys: string[] } | null>({ keys: ['a', 'b'] });
	let hide = $state(false);
	let count = $state(1);

	$effect(() => {
		if (hide) count = 2;
	});
	$effect(() => {
		if (hide) item = null;
	});
</script>

<button onclick={() => (hide = true)}>hide</button>
<button onclick={() => (item = { keys: ['a', 'b'] })}>show</button>

{#if item}
	<output out:fade>
		<p>{#each item.keys.slice(0, count) as k}<b>{k}</b>{/each}</p>
		<span>{#each count === 1 ? ['x'] : [] as x}<em>{x}</em>{:else}<i {@attach () => console.log('empty')}>!</i>{/each}</span>
	</output>
{/if}
