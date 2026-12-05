<script lang="ts">
	import { fork } from 'svelte';

	type Item = { id: number; v: number };

	let outer = $state(false);
	let list: Item[] = $state([]);
	let f: ReturnType<typeof fork>;

	const queued: Array<() => void> = [];

	function load(v: number) {
		console.log(`load ${v}`);
		return new Promise<number>((resolve) => queued.push(() => resolve(v)));
	}
</script>

<button onclick={() => (f = fork(() => { outer = true; list = [{ id: 1, v: 1 }]; }))}>fork</button>
<button onclick={() => (outer = true)}>outer</button>
<button onclick={() => (list = [{ id: 1, v: 0 }])}>list</button>
<button onclick={() => { for (const resolve of queued.splice(0)) resolve(); }}>resolve</button>
<button onclick={() => f.commit()}>commit</button>
<button onclick={() => f.discard()}>discard</button>
<button onclick={() => { outer = false; list = []; }}>reset</button>

<output>
	{#if outer}<span>{#each list as item (item.id)}<b>{item.v}|{await load(item.v)}</b>{/each}</span>{/if}
</output>
