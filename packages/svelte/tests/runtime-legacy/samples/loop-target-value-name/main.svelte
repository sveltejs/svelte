<script>
	let x = 0;
	let y = 0;

	function collect(items, $$value) {
		const result = [];
		for (x of items) result.push($$value);
		return result;
	}

	const result = collect([1, 2], 'value');

	$: double = 2 * y;
	$: for (y of [1, 2]) {}
</script>

<p>{x} {result.join(',')} {y} {double}</p>
