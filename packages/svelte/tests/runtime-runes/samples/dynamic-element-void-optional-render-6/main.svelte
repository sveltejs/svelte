<script>
	let { tag = 'input' } = $props();
	let loading = $state(false);
</script>

{#snippet spinner()}Loading...{/snippet}

<button onclick={() => (loading = true)}>load</button>
<svelte:element this={tag}>
	{@render (loading ? spinner : undefined)?.()}
</svelte:element>
