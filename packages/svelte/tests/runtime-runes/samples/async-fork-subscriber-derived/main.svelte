<script lang="ts">
	import { fork, getAbortSignal, type Fork } from 'svelte';
	import { createSubscriber } from 'svelte/reactivity';

	const subscribe = [0, 1, 2].map((id) =>
		createSubscriber(() => {
			console.log(`start ${id}`);
			getAbortSignal().addEventListener('abort', () => console.log(`abort ${id}`));
			return () => console.log(`stop ${id}`);
		})
	);

	let visible = $state(false);
	let id = $state(0);
	let calls = 0;
	const key = $derived.by(() => {
		if (++calls <= 5) subscribe[id]();
		return id;
	});

	let a: Fork, b: Fork;
</script>

<button onclick={() => { console.log(`peek ${key}`); visible = true; }}>show</button>
<button onclick={() => a = fork(() => id = 1)}>fork a</button>
<button onclick={() => b = fork(() => id = 2)}>fork b</button>
<button onclick={() => a.discard()}>discard a</button>
<button onclick={() => b.commit()}>commit b</button>
<button onclick={() => visible = false}>hide</button>

<output>
	{#if visible}
		{#key key}{id}{/key}
	{/if}
</output>
