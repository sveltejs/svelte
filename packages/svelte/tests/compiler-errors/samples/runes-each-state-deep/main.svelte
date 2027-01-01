{#each [{}] as { item = $state.deep({ n: 1 }, true) }}
	{item.n}
{/each}
