{#await Promise.reject({}) catch { item = $derived({ n: 1 }) }}
	{item.n}
{/await}
