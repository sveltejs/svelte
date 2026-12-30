<script lang="ts">
	import { readable } from 'svelte/store';

	let id = 0;
	const a = readable(0, (set) => {
		set(++id);
		console.log('start', id);
		return () => console.log('stop', id);
	});

	let store = $state.raw<typeof a | null>(a);

	$effect(() => {
		if (store) {
			console.log('open', $store);
			return () => console.log('close', $store);
		}
	});
</script>

<button onclick={() => (store = store ? null : a)}>toggle</button>
