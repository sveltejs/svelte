{#each [{}] as { item = await Promise.resolve({ n: 1 }) }}
	{item.n}
{/each}
