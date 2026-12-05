<script lang="ts">
	import { fork } from 'svelte';

	let outer = $state(false);
	let inner = $state(false);
	let n = $state(0);
	let f: ReturnType<typeof fork>;

	const queued: Array<() => void> = [];

	function push(v: number) {
		console.log(`push ${v}`);
		return new Promise<number>((resolve) => queued.push(() => resolve(v)));
	}
</script>

<button onclick={() => (f = fork(() => { outer = true; inner = true; n = 1; }))}>fork</button>
<button onclick={() => (outer = true)}>outer</button>
<button onclick={() => (inner = true)}>inner</button>
<button onclick={() => { for (const resolve of queued.splice(0)) resolve(); }}>resolve</button>
<button onclick={() => f.commit()}>commit</button>
<button onclick={() => f.discard()}>discard</button>
<button onclick={() => { outer = false; inner = false; n = 0; }}>reset</button>

<output>{#if outer}<section>{#if inner}{n}|{await push(n)}{/if}</section>{/if}</output>
