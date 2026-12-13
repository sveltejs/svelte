<script>
	import Nested from "./Nested.svelte";
</script>

<Nested>
	{#snippet row({ item })}
		{@const label = item.name.toUpperCase()}
		{@const count = item.count * 2}
		<div>
			<span>{label}: {count}</span>
		</div>
	{/snippet}
</Nested>
