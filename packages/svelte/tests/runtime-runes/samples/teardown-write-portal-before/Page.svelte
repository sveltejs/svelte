<script lang="ts">
	import { onMount } from 'svelte';

	let { name }: { name: string } = $props();

	onMount(() => {
		console.log(`mount ${name}`);
		return () => console.log(`destroy ${name}`);
	});
</script>

<p>{name}</p>
