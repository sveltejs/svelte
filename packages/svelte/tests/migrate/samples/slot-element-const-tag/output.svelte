<script>
	import Nested from "./Nested.svelte";
</script>

<Nested>
	{#snippet row({ item })}
		<div>
			{const label = $derived(item.name.toUpperCase())}
			{const count = $derived(item.count * 2)}
			<span>{label}: {count}</span>
		</div>
	{/snippet}
	{#snippet inline({ item })}
		<p>Hello {const name = $derived(item.name)} {name}!</p>
	{/snippet}
	{#snippet dynamic({ item })}
		<svelte:element this={tag}>
			{const { a, b } = $derived(item)}
			{a} {b}
		</svelte:element>
	{/snippet}
</Nested>
