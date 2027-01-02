<script lang="ts">
	import { onMount } from 'svelte';

	let { state, name }: { state: { host: { name: string } | null }; name: string | null } = $props();

	onMount(() => {
		console.log(`mount ${name}`);
		if (name === null) return;

		state.host = { name };
		return () => {
			state.host = null;
		};
	});
</script>
