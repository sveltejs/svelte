<script>
	let x = 0;

	function collect(items, $$value) {
		const result = [];
		x = 0;
		for (x of items) result.push($$value);
		return result;
	}

	const result = collect([1, 2], 'value');
</script>

<p>{x} {result.join(',')}</p>
