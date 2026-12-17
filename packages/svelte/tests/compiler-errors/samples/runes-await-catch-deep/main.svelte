{#await Promise.reject({}) catch { item = $state.deep({ n: 1 }, true) }}
	{item.n}
{/await}
