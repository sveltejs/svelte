<script lang="ts">
	let data = $state.raw<{ id: string } | null>({ id: 'a' });
	const pending = new Promise<string>(() => {});
</script>

<button onclick={() => (data = { id: 'b' })}>update</button>
<button onclick={() => (data = null)}>clear</button>

{await (data?.id === 'a' ? '' : pending)}
<output>
	<svelte:boundary>
		{#if data}
			{const id = $derived(data.id)}
			<p>{$state.eager(id)}</p>
			<p>{id}</p>
		{/if}
		<!-- Keep the direct read in a separate effect so it can't refresh the derived reader. -->
		{#if data}
			<p>{$state.eager(data.id)}</p>
		{/if}
		{#snippet failed(error)}
			<p>failed: {error.message}</p>
		{/snippet}
	</svelte:boundary>
</output>
