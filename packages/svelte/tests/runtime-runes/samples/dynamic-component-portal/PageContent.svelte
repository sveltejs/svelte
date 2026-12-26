<script lang="ts">
	import { onMount } from 'svelte';

	onMount(() => {
		console.log('mount');
		return () => console.log('destroy');
	});
</script>

new page
