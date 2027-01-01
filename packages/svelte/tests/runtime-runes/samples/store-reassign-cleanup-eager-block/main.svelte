<script lang="ts">
	import { readable } from 'svelte/store';

	let id = 0;
	const a = readable(0, (set) => set(++id));

	let store = $state.raw<typeof a | null>(a);
	let reconnect = $state(false);

	$effect(() => {
		console.log('open', $store);
		return () => console.log('close', $store);
	});

	$effect(() => {
		if (reconnect) {
			store = null;
			store = a;
		}
	});
</script>

<button onclick={() => (reconnect = true)}>reset</button>

{#if $store}<p>connected</p>{/if}
