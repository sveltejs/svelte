<script>
	let { tag, slots } = $props();
</script>

<svelte:element this={tag}>
	{@render slots?.content()}
</svelte:element>
