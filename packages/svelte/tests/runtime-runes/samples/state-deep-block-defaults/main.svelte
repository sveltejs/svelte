{#snippet row(item = $state.deep({ count: 1 }))}
	<output>{item.count}</output>
{/snippet}

{@render row()}

{#each [{}] as { item = $state.deep({ count: 2 }) }}
	<output>{item.count}</output>
{/each}

{#snippet list(n, [item] = $state.deep([{ n }]))}
	<output>{item.n}</output>
{/snippet}

{@render list(3)}
