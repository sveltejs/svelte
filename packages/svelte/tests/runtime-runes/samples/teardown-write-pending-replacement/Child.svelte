<script lang="ts">
	import { onMount } from 'svelte';

	let { value }: { value: boolean } = $props();

	onMount(() => {
		console.log('mount child');
		return () => console.log('destroy child');
	});
</script>

{value}
