<script lang="ts">
	import { fork } from 'svelte';

	let outer = $state(false);
	let list: number[] = $state([]);
	let f: ReturnType<typeof fork>;

	const queued: Array<() => void> = [];

	function load(x: number) {
		console.log(`load ${x}`);
		return new Promise<number>((resolve) => queued.push(() => resolve(x)));
	}
</script>

<button onclick={() => (f = fork(() => { outer = true; list = [1, 2]; }))}>preload</button>
<button onclick={() => (outer = true)}>reveal</button>
<button onclick={() => (list = [1, 2])}>list</button>
<button onclick={() => { for (const resolve of queued.splice(0)) resolve(); }}>resolve</button>
<button onclick={() => f.commit()}>commit</button>
<button onclick={() => f.discard()}>discard</button>
<button onclick={() => { outer = false; list = []; }}>reset</button>

<output>
	{#if outer}
		<span>{#each list as x (x)}<b>{await load(x)}</b>{/each}</span>
	{/if}
</output>
