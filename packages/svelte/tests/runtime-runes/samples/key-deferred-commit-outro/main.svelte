<script lang="ts">
	import { fade } from 'svelte/transition';
	import Child from './Child.svelte';

	let item = $state<{ id: number; side: number } | null>({ id: 1, side: 1 });
	let go = $state(false);

	$effect(() => {
		if (go) item = { id: 1, side: 2 };
	});
	$effect(() => {
		if (go) item = null;
	});
</script>

<button onclick={() => (go = true)}>hide</button>
<output>
	{#if item}
		<div out:fade={{ duration: 300 }}>
			<Child id={item.id} side={item.side} />
		</div>
	{/if}
</output>
