<script lang="ts">
	import { readable } from 'svelte/store';

	let id = 0;
	const a = readable(0, (set) => set(++id));

	let store = $state.raw<typeof a | null>(a);

	$effect(() => {
		console.log('open', $store);
		return () => console.log('close', $store);
	});

	function reset() {
		store = null;
		store = a;
	}
</script>

<button onclick={reset}>reset</button>

<p>{await Promise.resolve($store)}</p>
