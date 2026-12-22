{#each [{}] as { item = $derived.deep({ n: 1 }) }}
	{item.n}
{/each}
