<script>
	const raw = { a: 1 };
	let items = $state([raw]);

	// a real mismatch: the element is the proxy, the argument is the raw
	const found = items.includes(raw);
</script>

<p>{found}</p>
