<script lang="ts">
	import { onMount } from 'svelte';

	console.log('init');

	$effect.pre(() => {
		console.log('pre');
	});

	onMount(() => {
		console.log('mount');
		return () => console.log('destroy');
	});
</script>

<span>content</span>
