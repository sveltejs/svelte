<script lang="ts">
	import { fork, type Fork } from 'svelte';
	import { createSubscriber } from 'svelte/reactivity';

	const updates: Array<(() => void) | undefined> = [];
	const subscribe = [0, 1].map((id) =>
		createSubscriber((update) => {
			updates[id] = update;
			console.log(`start ${id}`);
			return () => {
				updates[id] = undefined;
				console.log(`stop ${id}`);
			};
		})
	);

	let calls = 0;
	async function load(id: number) {
		// Bound the loop if a teardown invalidates the other run again
		if (++calls <= 4) subscribe[id]();
		console.log(`load ${id}`);
		return id;
	}

	let id = $state(0);
	const value = $derived(await load(id));
	let pending: Fork;
</script>

<button onclick={() => pending = fork(() => id = 1)}>fork</button>
<button onclick={() => pending.discard()}>discard</button>
<button onclick={() => pending.commit()}>commit</button>
<button onclick={() => updates[0]?.()}>notify</button>
<output>{value}</output>
