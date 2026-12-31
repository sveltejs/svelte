<script>
	const dummy = $state({
		foo: 'bar'
	});
</script>

<input bind:value={dummy.foo}>
