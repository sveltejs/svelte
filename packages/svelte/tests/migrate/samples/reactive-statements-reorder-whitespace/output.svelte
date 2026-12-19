<script>
	let value = 0;

	let total = $derived(value + 1);
	let doubled = $derived(total * 2);
	let square = $derived(doubled ** 2);
</script>

<p>{square}</p>
