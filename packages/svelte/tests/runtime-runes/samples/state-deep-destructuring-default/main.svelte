<script>
	let {
		item = $state.deep({ count: 0 }),
		provided = $state.deep(first),
		items: [first] = $state.deep([{ count: 1 }])
	} = $state.raw({ provided: { count: 2 } });
</script>

<output>{item.count} {first.count} {provided.count}</output>
