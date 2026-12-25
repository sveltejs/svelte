<script module>
	const values = $derived.by(() => {
		let items = $state.raw([]);
		return items;
	});
</script>

<script>
	function compute(value) {
		let x = $state(0);
		x = value;
		return x;
	}
</script>
