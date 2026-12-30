<script>
	const rest = { defaultValue: undefined };
</script>

<form>
	<input type="range" step="2" value="5" defaultValue="2" />
	<input type="range" step="2" value={5} defaultValue={undefined} />
	<input type="range" step="2" value={5} {...rest} />
	<svelte:element this={'input'} type="range" step="2" value={5} {...rest} />
</form>
