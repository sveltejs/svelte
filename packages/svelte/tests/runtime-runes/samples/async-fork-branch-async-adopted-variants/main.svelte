<script lang="ts">
	import { fork } from 'svelte';

	let show = $state(false);
	let n = $state(0);
	let a: ReturnType<typeof fork>;
	let b: ReturnType<typeof fork>;

	const queued: Array<() => void> = [];
	let id = 0;

	function load(value: number | string) {
		console.log(value);
		const result = value === 'c' ? value : `request ${++id}`;
		return new Promise<string>((resolve) => queued.push(() => resolve(result)));
	}

	function preload() {
		id = 0;
		a = fork(() => {
			show = true;
			n = 1;
		});
	}
</script>

<button onclick={preload}>preload</button>
<button onclick={() => (show = true)}>show</button>
<button onclick={() => (b = fork(() => (show = true)))}>fork b</button>
<button onclick={() => { show = false; n = 0; }}>reset</button>
<button onclick={() => { for (const resolve of queued.splice(0)) resolve(); }}>resolve</button>
<button onclick={() => a.discard()}>discard a</button>
<button onclick={() => a.commit()}>commit a</button>
<button onclick={() => b.commit()}>commit b</button>

<output>
	{#if show}<p>{await load('c')}</p>{/if}
	{#if show}<section>{n}|{await load(n)}</section>{/if}
</output>
