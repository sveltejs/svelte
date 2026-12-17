{#each [{}] as { item = $state.deep(await Promise.resolve({ n: 1 })) }}
	{item.n}
{/each}
