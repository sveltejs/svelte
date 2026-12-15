<script lang="ts">
	let data = $state.raw<{ id: string } | null>({ id: 'a' });
	let prefix = $state('');
	const { promise, resolve } = Promise.withResolvers<string>();
</script>

<button onclick={() => (data = null)}>navigate</button>
<button onclick={() => (prefix = 'new: ')}>update</button>
<button onclick={() => resolve('b')}>resolve</button>

<output>
	<svelte:boundary>
		{#if data}
			{const id = $derived(prefix + data.id)}
			<p>{$state.eager(id)}</p>
			<p>{id}</p>
			<p>{$state.eager(prefix + data.id)}</p>
		{:else}
			<p>{await promise}</p>
		{/if}
		{#snippet failed(error)}
			<p>boundary failed: {error.message}</p>
		{/snippet}
	</svelte:boundary>
</output>
