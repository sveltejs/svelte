<script lang="ts">
	import { onMount } from 'svelte';

	let { store }: { store: { title: string | null } } = $props();

	onMount(() => {
		store.title = 'child';

		return () => {
			store.title = null;
		};
	});
</script>

{store.title}
