<script lang="ts">
	import { getAbortSignal } from 'svelte';

	let pending = $state(false);
	let shared = $state(0);
	let trigger = $state(false);
	let id = $state(0);

	const queued: Array<() => void> = [];

	function load(v: number) {
		console.log('load', v);
		getAbortSignal().addEventListener('abort', () => console.log('aborted', v));
		return new Promise<string>((fulfil) => queued.push(() => fulfil(`data-${v}`)));
	}

	$effect(() => {
		if (trigger) {
			id = 1;
			shared = 2;
		}
	});
</script>

<button onclick={() => { pending = true; shared = 1; }}>start</button>
<button onclick={() => (trigger = true)}>load</button>
<button onclick={() => queued.shift()?.()}>resolve</button>

<p>{shared}</p>

{#if pending}
	{await new Promise(() => {})}
{/if}

<output>
	{#await load(id)}
		loading
	{:then value}
		{value}
	{/await}
</output>
