<script>
	let { user = await Promise.resolve({ n: 1 }) } = $derived({});
</script>

<output>{user.n}</output>
