<script lang="ts">
	import { onMount } from 'svelte';

	let { name, onmount }: { name: string; onmount?: () => void } = $props();

	onMount(() => {
		console.log(`mount ${name}`);
		onmount?.();
		return () => console.log(`destroy ${name}`);
	});
</script>

{name}
