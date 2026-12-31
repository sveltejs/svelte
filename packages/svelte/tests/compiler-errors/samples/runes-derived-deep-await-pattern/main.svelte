<script>
	let { user = $state.deep(await Promise.resolve({ n: 1 })) } = $derived.deep({});
</script>

<output>{user.n}</output>
