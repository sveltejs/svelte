<script>
	let value = 0;

	$: doubled = total * 2;

	$: total = value + 1;

	$: square = doubled ** 2;
</script>

<p>{square}</p>
