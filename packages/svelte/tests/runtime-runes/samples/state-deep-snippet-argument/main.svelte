{#snippet row(item)}
	<button onclick={() => item.count++}>{item.count}</button>
{/snippet}

{@render row($state.deep({ count: 0 }))}
