<script lang="ts">
	let { tag = 'input' } = $props();
	let loading = $state(false);

	const slots = {
		get content() {
			console.log('read');
			return loading ? spinner : undefined;
		}
	};
</script>

{#snippet spinner()}Loading...{/snippet}

<button onclick={() => (loading = true)}>load</button>
<svelte:element this={tag}>
	{@render slots.content?.()}
	{@render (loading ? spinner : undefined)?.()}
</svelte:element>
