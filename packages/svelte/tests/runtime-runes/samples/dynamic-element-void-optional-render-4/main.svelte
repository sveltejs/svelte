<script>
	let { tag = 'input' } = $props();

	function get_snippet() {
		throw new Error('should not be called');
	}
</script>

<svelte:element this={tag}>
	{@render get_snippet()?.()}
</svelte:element>
