<script lang="ts">
	import Child from './Child.svelte';

	const first = $derived(await Promise.resolve({ n: 1 }));
	const second = await Promise.resolve({ n: 2 });
</script>

{#snippet row(item = first)}
	<output>{item.n}</output>
{/snippet}

<Child {row} />

{#each [{}] as { item = second }}
	<output>{item.n}</output>
{/each}
