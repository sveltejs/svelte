<script lang="ts">
	import Child from './Child.svelte';

	const items = $state([Promise.resolve('a')]);
	const { promise, resolve } = Promise.withResolvers<string>();
</script>

<button onclick={() => items.push(promise)}>add</button>
<button onclick={() => items.reverse()}>reverse</button>
<button onclick={() => resolve('b')}>resolve</button>

{#snippet row(label: string)}
	<i>{label}</i>
{/snippet}

<output>
	{#each items as item (item)}
		<Child label={await item} />
	{/each}
	{#each items as item}
		{@render row(await item)}
	{/each}
</output>
