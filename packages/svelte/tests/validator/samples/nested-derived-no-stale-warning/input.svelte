<script>
	let data = $state({ nested: { id: 123 } });

	// `id` is a derived declared inside a function, so reading it here is fine
	const moreData = $derived.by(() => {
		const id = $derived(data.nested.id);
		return id * 2;
	});

	// a top-level derived read outside a closure still warns
	const doubled = $derived(data.nested.id * 2);
	const initial = doubled;
</script>

<p>{moreData} {initial}</p>
