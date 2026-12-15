<script lang="ts">
	let { data } = $props();
	const id = $derived(data.a.id);
</script>

<!-- A persistent error belongs to the boundary that owns `id`, not the one that reads it. -->
<svelte:boundary>
	<p>page A: {$state.eager(id)}</p>
	{#snippet failed()}
		<p>inner boundary failed</p>
	{/snippet}
</svelte:boundary>
