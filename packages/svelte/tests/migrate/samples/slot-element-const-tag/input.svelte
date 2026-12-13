<script>
	import Nested from "./Nested.svelte";
</script>

<Nested>
	<div slot="row" let:item>
		{@const label = item.name.toUpperCase()}
		{@const count = item.count * 2}
		<span>{label}: {count}</span>
	</div>
</Nested>
