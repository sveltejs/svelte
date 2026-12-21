<script lang="ts">
	import { fork, type Fork } from 'svelte';

	let count = $state(0);
	let f: Fork;
	const queue: Array<() => void> = [];

	function load(n: number) {
		console.log(n);
		return new Promise<number>((resolve) => queue.push(() => resolve(n)));
	}
</script>

<button onclick={() => f = fork(() => count = 1)}>fork</button>
<button onclick={() => count = 2}>show</button>
<button onclick={() => f.discard()}>discard</button>
<button onclick={() => queue.shift()?.()}>resolve first</button>
<button onclick={() => queue.splice(1, 1)[0]?.()}>resolve second</button>

<output>
	{#if count > 0}
		{const a = $derived(await load(count))}
		{const b = $derived(await load(a + 1))}
		{b}
	{/if}
</output>
