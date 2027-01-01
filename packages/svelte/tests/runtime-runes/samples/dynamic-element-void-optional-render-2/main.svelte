<script lang="ts">
	let { tag = 'input' } = $props();

	function fail() {
		throw new Error('should not be called');
	}

	const content = $derived(fail());
	const slots = {
		get content() {
			return fail();
		}
	};
</script>

<svelte:element this={tag}>
	{@render fail()?.()}
	{@render content?.()}
</svelte:element>

<svelte:element this={tag}>
	{@render slots?.content?.()}
</svelte:element>
