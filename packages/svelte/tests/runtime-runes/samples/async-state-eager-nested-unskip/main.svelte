<script lang="ts">
	let outer = $state.raw<{ id: string } | null>({ id: 'o' });
	let inner = $state.raw<{ id: string } | null>({ id: 'a' });
	const pending = new Promise<string>(() => {});
</script>

<button onclick={() => (inner = null)}>hide inner</button>
<button onclick={() => (outer = null)}>hide outer</button>
<button onclick={() => (inner = { id: 'b' })}>show inner</button>
<button onclick={() => (outer = { id: 'o' })}>show outer</button>

{await (outer ? '' : pending)}
{await (inner ? '' : pending)}
<output>
	<svelte:boundary>
		{#if outer}
			{#if inner}
				{const id = $derived(outer.id + inner.id)}
				<p>{$state.eager(id)}</p>
			{/if}
		{/if}
		{#snippet failed(error)}
			<p>failed: {error.message}</p>
		{/snippet}
	</svelte:boundary>
</output>
