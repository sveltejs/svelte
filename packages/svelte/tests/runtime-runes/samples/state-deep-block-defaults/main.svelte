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

{#snippet nested({ n, items: [item] = $state.deep([{ n }]) })}
	<output>{item.n}</output>
{/snippet}

{@render nested({ n: 4 })}

{#each [{ n: 5 }] as { n, items: [item] = $state.deep([{ n }]) }}
	<output>{item.n}</output>
{/each}
