<script>
	const refs = { api: { get: () => null, set: () => {} } };
</script>

<div bind:this={refs.api.get, refs.api.set}></div>
