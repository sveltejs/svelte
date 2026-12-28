<script lang="ts">
	import { fork } from 'svelte';

	let a = $state(false);
	let b = $state(false);
	let n = $state(0);
	let f: ReturnType<typeof fork>;

	const queued: Array<() => void> = [];

	function load(v: number) {
		console.log(`load ${v}`);
		return new Promise<number>((resolve) => queued.push(() => resolve(v)));
	}
</script>

<button onclick={() => (b = true)}>show</button>
<button onclick={() => (f = fork(() => { a = true; }))}>fork</button>
<button onclick={() => (b = false)}>hide</button>
<button onclick={() => (n = 1)}>update n</button>
<button onclick={() => { for (const r of queued.splice(0)) r(); }}>resolve</button>
<button onclick={() => f.commit()}>commit</button>

<output>
	{#if a || b}
		<p>{n}|{await load(n)}</p>
	{/if}
</output>
