<script>
	import Nested from "./Nested.svelte";
</script>

<Nested>
	<div slot="row" let:item>
		{@const label = item.name.toUpperCase()}
		{@const count = item.count * 2}
		<span>{label}: {count}</span>
	</div>
	<p slot="inline" let:item>Hello {@const name = item.name} {name}!</p>
	<svelte:element this={tag} slot="dynamic" let:item>
		{@const { a, b } = item}
		{a} {b}
	</svelte:element>
</Nested>
