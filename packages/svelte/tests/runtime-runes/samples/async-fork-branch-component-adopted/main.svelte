<script lang="ts">
	import { fork } from 'svelte';
	import Child from './Child.svelte';

	let show = $state(false);
	let n = $state(0);
	let a: ReturnType<typeof fork>;

	const queued: Array<() => void> = [];
	let id = 0;

	function load(value: number) {
		console.log(value);
		const result = `request ${++id}`;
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
<button onclick={() => { show = false; n = 0; }}>reset</button>
<button onclick={() => { for (const resolve of queued.splice(0)) resolve(); }}>resolve</button>
<button onclick={() => a.discard()}>discard</button>
<button onclick={() => a.commit()}>commit</button>

<output>{#if show}<Child {load} {n} />{/if}</output>
