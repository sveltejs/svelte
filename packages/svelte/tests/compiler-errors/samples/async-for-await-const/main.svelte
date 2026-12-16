<script>
	const last = $state(0);
	for await (last of [1, 2]) {
		await 0;
	}
</script>
