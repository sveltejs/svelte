<svelte:options runes />

<script>
	let { value = $bindable(), entity = $bindable() } = $props();

	$effect(() => {
		entity.value = value;
	});
</script>

<input bind:value />My text
