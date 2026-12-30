<svelte:options runes />

<script>
	let { value = $bindable(), onchange } = $props();

	$effect(() => {
		value = 'updated';
		onchange?.('updated');
	});
</script>
