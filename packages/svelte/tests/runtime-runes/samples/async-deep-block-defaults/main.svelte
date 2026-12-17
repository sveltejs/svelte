<script lang="ts">
	const first = $derived.deep(await Promise.resolve({ n: 1 }));
	const second = await Promise.resolve({ n: 2 });
</script>

{#snippet row(item = $state.deep(first))}
	<output>{item.n}</output>
{/snippet}

{@render row()}

{#each [{}] as { item = $state.deep(second) }}
	<output>{item.n}</output>
{/each}
