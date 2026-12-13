<script lang="ts">
	const items = $state([{ id: 'a', label: Promise.resolve('a') }]);
	let resolve: (label: string) => void;
</script>

<button onclick={() => {
	const deferred = Promise.withResolvers<string>();
	resolve = deferred.resolve;
	items.push({ id: 'b', label: deferred.promise });
}}>add</button>
<button onclick={() => items.reverse()}>reverse</button>
<button onclick={() => resolve('b')}>resolve</button>

{#snippet row(label: string)}
	<li>{label}</li>
{/snippet}

<output>
	{#each items as item (item.id)}
		{@render row(await item.label)}
	{/each}
</output>
