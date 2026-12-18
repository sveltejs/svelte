<script lang="ts">
	let data = $state.raw<{ id: string } | null>({ id: 'a' });
</script>

<button onclick={() => (data = null)}>clear</button>

<output>
	<svelte:boundary>
		{#if data}
			{const id = $derived(data.id)}
			<p>{$state.eager(id)}</p>
		{/if}
		{#snippet failed(error)}
			<p>boundary failed: {error.message}</p>
		{/snippet}
	</svelte:boundary>
</output>
