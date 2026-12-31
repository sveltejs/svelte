<svelte:options runes />

<script>
	let { value = $bindable() } = $props();

	$effect(() => {
		value = 'updated';
	});
</script>
